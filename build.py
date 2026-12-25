#!/usr/bin/env python3
"""把模块化的 index.html + css/ + js/ 合并打包成单文件自包含 HTML（双击离线可用）。"""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "dist" / "bead-studio-standalone.html"


def build() -> Path:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "css" / "style.css").read_text(encoding="utf-8")

    # 内联 CSS
    html, n = re.subn(
        r'<link\s+rel="stylesheet"\s+href="css/style\.css">',
        lambda _: f"<style>\n{css}\n</style>",
        html,
        count=1,
    )
    assert n == 1, "未找到 css/style.css 的 link 标签"

    # 按页面中出现顺序内联所有 js/*.js
    def repl(m: re.Match) -> str:
        src_path = m.group(1)
        code = (ROOT / src_path).read_text(encoding="utf-8")
        # 避免内联代码中出现 </script 提前闭合标签（转义为 <\/script）
        code_safe = re.sub(r"</script", r"<\/script", code, flags=re.I)
        return f"<script>\n{code_safe}\n</script>"

    html, n = re.subn(r'<script\s+src="(js/[^"]+\.js)"></script>', repl, html)
    assert n >= 1, "未找到任何 js/*.js 的 script 标签"

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    print(f"已生成 {OUT} ({OUT.stat().st_size / 1024:.1f} KB)")
    return OUT


if __name__ == "__main__":
    build()
