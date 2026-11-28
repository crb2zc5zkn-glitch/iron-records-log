#!/usr/bin/env python3
"""Build the claude.ai artifact from index.html, so both versions come from one file.

Usage: python3 tools/build_artifact.py [output.html]   (default: artifact/iron-records-log.html)
The artifact swaps the PWA parts for claude.ai ones: Google Fonts instead of local files,
database sync (tools/artifact_sync.js) instead of Supabase, the downloads capability,
and no service worker.
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
s = (ROOT / "index.html").read_text()
SYNC = (ROOT / "tools" / "artifact_sync.js").read_text()

def sub(pattern, repl, count=1, flags=0):
    global s
    s, n = re.subn(pattern, lambda m: repl, s, count=count, flags=flags)
    if not n:
        sys.exit("build failed, pattern not found: " + pattern)

# head: only the title, side-fit meta and web fonts
title = re.search(r"<title>.*?</title>", s).group(0)
sub(r"\A.*?(?=<style>)", title + '\n<meta name="claude:viewport-fit-sides" content="cover">\n'
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap">\n', flags=re.S)
sub(r"(?:@font-face\{[^\n]*\n)+", "")
# theme and phone side gutters
sub(r"(@media \(prefers-color-scheme: dark\)\{\s*):root\{", "@media (prefers-color-scheme: dark){\n  :root:not([data-theme=\"light\"]){ color-scheme:dark;")
sub(r':root\[data-theme="light"\]\{', ':root[data-theme="light"]{ color-scheme:light;')
sub(r':root\[data-theme="dark"\]\{', ':root[data-theme="dark"]{ color-scheme:dark;')
sub(r"(?<=\.wrap\{max-width:700px; margin:0 auto; )padding:0 14px\}",
    "padding-top:0; padding-bottom:0; padding-left:max(16px,env(safe-area-inset-left,0px)); padding-right:max(16px,env(safe-area-inset-right,0px))}")
sub(r"padding-bottom:env\(safe-area-inset-bottom\)\}",
    "padding-bottom:env(safe-area-inset-bottom,0px); padding-left:env(safe-area-inset-left,0px); padding-right:env(safe-area-inset-right,0px)}")
sub(r"</head>\n<body>\n", "")
# backup file goes through the downloads capability
sub(r'      try\{\n        const url=URL\.createObjectURL.*?\n      \}catch\(e\)\{[^\n]*\n',
    '      try{ const d=window.claude&&window.claude.use?await window.claude.use("downloads"):null; if(!d){ toast("Saving files isn\'t available here — use the backup code instead"); return; }\n'
    '        await d.save({filename:"iron-records-log-backup-"+todayISO()+".json",data:JSON.stringify(state,null,1)}); }\n'
    '      catch(e){ if(!(e&&e.code==="declined")) toast("Couldn\'t save the file — use the backup code instead"); }\n', flags=re.S)
# database sync, inserted before start-up so its overrides take effect
i = s.rindex("\ninitDock();")
s = s[:i] + SYNC.rstrip("\n") + s[i:]
sub(r'if\("serviceWorker" in navigator\)[^\n]*\n', "")
s = s[:s.rindex("</body>")].rstrip() + "\n"

out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "artifact" / "iron-records-log.html"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(s)
print(out, len(s.encode()), "bytes")
