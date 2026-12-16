#!/usr/bin/env python3
"""
Zero-dependency test runner that strips TypeScript type annotations from the pure core
modules and executes tools/run_core_tests.ts inside macOS JavaScriptCore (jsc).
"""

import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"

FILES_IN_ORDER = [
    "assets/scripts/config/ParcelConfig.ts",
    "assets/scripts/config/LevelConfig.ts",
    "assets/scripts/config/LeaderboardConfig.ts",
    "assets/scripts/core/Types.ts",
    "assets/scripts/core/BoardEngine.ts",
    "assets/scripts/core/LevelGenerator.ts",
    "tools/run_core_tests.ts",
]


def strip_ts(code: str) -> str:
    # Remove import lines
    code = re.sub(r"^\s*import\s+[\s\S]*?from\s+['\"][^'\"]+['\"];\s*$", "", code, flags=re.MULTILINE)
    # Remove export interface / type blocks
    lines = code.splitlines()
    out = []
    skip_brace = 0
    in_type_alias = False
    for line in lines:
        stripped = line.strip()
        if skip_brace > 0:
            skip_brace += line.count("{") - line.count("}")
            continue
        if in_type_alias:
            if ";" in stripped:
                in_type_alias = False
            continue
        if re.match(r"^(export\s+)?interface\s+\w+", stripped):
            skip_brace = line.count("{") - line.count("}")
            if skip_brace <= 0 and "{" not in line:
                skip_brace = 1
            continue
        if re.match(r"^(export\s+)?type\s+\w+\s*=", stripped):
            if ";" not in stripped:
                in_type_alias = True
            continue
        out.append(line)
    code = "\n".join(out)

    # Remove export keywords
    code = re.sub(r"\bexport\s+(?=(class|function|const|let|var)\b)", "", code)
    # Remove access modifiers (public/private/protected)
    code = re.sub(r"\b(public|private|protected)\s+(?=(static\s+)?\w+)", "", code)
    # Remove TypeScript non-null assertions like s.front[j]!.isMystery
    code = re.sub(r"(\]|\w)!\.", r"\1.", code)
    # Remove generic params on functions and methods: function <T>( / shuffle<T>(
    code = re.sub(r"function\s*<[^>]+>\s*\(", "function (", code)
    code = re.sub(r"^(\s*(?:static\s+)?\w+)\s*<[A-Za-z_,\s]+>\s*\(", r"\1(", code, flags=re.MULTILINE)
    # Remove `as SomeType` assertions (do not consume closing ']' of enclosing index expressions)
    code = re.sub(r"\s+as\s+[A-Za-z_][\w<>]*(?:\[\])*", "", code)
    # Remove class property declarations with types & no initializer, e.g. `    state: BoardState;`
    code = re.sub(r"^(\s+)(\w+)\s*:\s*[^=;\n]+;\s*$", r"\1// field \2", code, flags=re.MULTILINE)
    # Remove typed variable/field annotations with initializers: `const x: Type = ...` or `    undoStack: Type[] = [];`
    code = re.sub(r"((?:const|let|var)\s+\w+)\s*:\s*[^=\n]+\s*=(?!=)", r"\1 =", code)
    code = re.sub(r"^(\s{4}\w+)\s*:\s*[^=\n;,?]+\s*=(?!=)", r"\1 =", code, flags=re.MULTILINE)
    # Handle multiline method signatures by joining lines when a method def has unclosed '('
    joined_lines = []
    raw_lines = code.splitlines()
    idx = 0
    while idx < len(raw_lines):
        line = raw_lines[idx]
        is_sig = re.match(r"^\s*(static\s+)?(?!if\b|for\b|while\b|switch\b|catch\b|return\b)(\w+|function\s+\w*)\s*\(", line)
        if is_sig and line.count("(") > line.count(")"):
            acc = line
            while acc.count("(") > acc.count(")") and idx + 1 < len(raw_lines):
                idx += 1
                acc += " " + raw_lines[idx].strip()
            joined_lines.append(acc)
        else:
            joined_lines.append(line)
        idx += 1

    # Strip function / method parameter and return type annotations line by line safely
    cleaned_lines = []
    for line in joined_lines:
        m_kw = re.search(r"\b(function|constructor)\b", line)
        is_method = re.match(
            r"^\s*(static\s+)?(?!if\b|for\b|while\b|switch\b|catch\b|return\b|new\b)\w+\s*\(", line
        )
        if (m_kw or is_method) and "{" in line and not re.match(r"^\s*\w+\s*\([^)]*\)\s*;", line):
            # Find matching '(' .. ')' for parameter list
            open_i = line.find("(", m_kw.end()) if m_kw else line.find("(")
            depth = 0
            close_i = -1
            for ci in range(open_i, len(line)):
                if line[ci] == "(":
                    depth += 1
                elif line[ci] == ")":
                    depth -= 1
                    if depth == 0:
                        close_i = ci
                        break
            if open_i >= 0 and close_i > open_i:
                params = line[open_i + 1 : close_i]
                rest = line[close_i + 1 :]
                # Remove return type before body '{' (the last '{' on the declaration line)
                brace_i = rest.rfind("{")
                if brace_i >= 0:
                    rest = " " + rest[brace_i:]
                new_params = []
                pdepth = 0
                cur = []
                for ch in params:
                    if ch in "({[<":
                        pdepth += 1
                    elif ch in ")}]>":
                        pdepth -= 1
                    if ch == "," and pdepth == 0:
                        new_params.append("".join(cur))
                        cur = []
                    else:
                        cur.append(ch)
                if cur:
                    new_params.append("".join(cur))
                fixed_params = []
                for p in new_params:
                    ps = p.strip()
                    if not ps:
                        continue
                    if "=" in ps and "=>" not in ps:
                        left, right = ps.split("=", 1)
                        pname = left.split(":", 1)[0].strip().rstrip("?")
                        fixed_params.append(f"{pname} = {right.strip()}")
                    else:
                        pname = ps.split(":", 1)[0].strip().rstrip("?")
                        fixed_params.append(pname)
                line = line[: open_i + 1] + ", ".join(fixed_params) + ")" + rest
        cleaned_lines.append(line)
    return "\n".join(cleaned_lines)


def main():
    bundle = ["var console = { log: function() { print(Array.prototype.slice.call(arguments).join(' ')); } };\n"]
    for rel in FILES_IN_ORDER:
        full = os.path.join(ROOT, rel)
        with open(full, "r", encoding="utf-8") as f:
            raw = f.read()
        bundle.append(f"// === {rel} ===\n" + strip_ts(raw) + "\n")

    js_source = "\n".join(bundle)
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as tf:
        tf.write(js_source)
        tmp_path = tf.name

    try:
        proc = subprocess.run([JSC, tmp_path], capture_output=True, text=True)
        if proc.stdout:
            print(proc.stdout.strip())
        if proc.stderr:
            print("STDERR:", proc.stderr.strip(), file=sys.stderr)
        if proc.returncode != 0:
            # Helpful debug dump of lines around error if needed
            print(f"Test run failed with exit code {proc.returncode} (tmp: {tmp_path})", file=sys.stderr)
            sys.exit(proc.returncode)
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


if __name__ == "__main__":
    main()
