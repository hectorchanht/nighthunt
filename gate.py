#!/usr/bin/env python3
"""夜獵簡單版 deploy gate — 機制唔靠記性。部署前行：python3 gate.py [dir]
唔過 exit 1 擋部署。查：link card 齊+域名正確、og.png 1200x630、
存檔相容標記、entity caps、檔案大小、結算累積標記、public copy 冇 Calgary。"""
import re, struct, sys
from pathlib import Path

d = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
html_p, og_p = d / "index.html", d / "og.png"
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok: fails.append(msg)

check(html_p.exists(), "index.html exists")
if not html_p.exists(): sys.exit(1)
html = html_p.read_text(encoding="utf-8", errors="replace")
size = html_p.stat().st_size
check(size < 235_000, f"index.html size {size} < 235KB（2026-12-23 加 100 人困獸鬥+十職業剪影後上限，唔准無限肥）")

# link card day one
for prop in ["og:title","og:description","og:type","og:url","og:site_name",
             "og:image","og:image:width","og:image:height","og:image:alt"]:
    check(f'property="{prop}"' in html, f"meta {prop}")
check('name="twitter:card" content="summary_large_image"' in html, "twitter:card summary_large_image")
check('name="description"' in html, "meta description")
check('name="viewport"' in html, "viewport meta")

# og 域名正確 + url/image 同域
allowed = {"nighthunt.dawnstudio.app", "nighthunt-simple.pages.dev"}
def meta(prop):
    m = re.search(rf'property="{prop}" content="([^"]*)"', html)
    return m.group(1) if m else ""
from urllib.parse import urlparse
u, img = urlparse(meta("og:url")), urlparse(meta("og:image"))
check(u.netloc in allowed, f"og:url domain {u.netloc} allowed")
check(img.netloc == u.netloc and img.path.endswith("/og.png"), "og:image same domain + /og.png")
check(meta("og:image:width") == "1200" and meta("og:image:height") == "630", "og:image dims declared 1200x630")

# og.png 真尺寸（PNG IHDR）
if og_p.exists():
    head = og_p.read_bytes()[:24]
    ok = head[:8] == b"\x89PNG\r\n\x1a\n"
    w, h = struct.unpack(">II", head[16:24]) if ok else (0, 0)
    check(ok and (w, h) == (1200, 630), f"og.png real size {w}x{h} == 1200x630")
else:
    check(False, "og.png exists")

# 存檔相容：save key 唔准改名（改名=玩家進度清零）
check('localStorage.getItem("nh_simple_save_v1' in html, "save read key nh_simple_save_v1")
check('localStorage.setItem("nh_simple_save_v1' in html, "save write key nh_simple_save_v1")

# entity caps 存在（效能硬閘）
caps = re.findall(r"[A-Za-z_.]+\.length\s*<\s*\d+", html)
check(len(caps) >= 3, f"entity caps present ({len(caps)}: {caps[:5]})")

# 死咗都唔係白死：結算累積標記
for marker in ["結算", "下一格"]:
    check(marker in html, f"settlement marker 「{marker}」")

# public copy 唔提 Calgary（Hector 居住地私隱）
check("Calgary" not in html and "卡加利" not in html, "no Calgary in public copy")

# 程序裝備 + PoE 課程標記（2026-12-22 接入，唔准靜默消失）
for marker in ["SAVE.loot","rollLoot","dropLoot","applyLoot","SAVE.orbs","lootCraft","charPanelHtml","data-term","resText"]:
    check(marker in html, f"loot/lesson marker {marker}")

# PvP 競技場 + ELO + 自動平衡標記（2026-12-22 Hector 批准，唔准靜默消失）
for marker in ["SAVE.pvp","pvpEloDelta","pvpMakeOpponent","pvpStartMode","gauntlet","tourney","SAVE.balance","balRecord","balAdapt","pvpFriendsHtml","pvpChallengeLink","spar"]:
    check(marker in html, f"pvp/balance marker {marker}")

# Demo 介紹模式標記（2026-12-22 Hector：面對面 Demo，唔准靜默消失）
for marker in ["demoOpen","demoScreen1","demoScreen2","demoScreen4","demoEnd","DEMO.mySnap"]:
    check(marker in html, f"demo marker {marker}")

# 主動擴充標記（2026-12-22 Hector 授權：評分/圖鑑/任務/分享碼/垃圾話）
for marker in ["lootScore","lootCodexHtml","lootWeakestHtml","pvpDailyQuests","pvpTaunt","buildShare","講者提示"]:
    check(marker in html, f"expand marker {marker}")


# 腐化玉 + 試煉詞綴標記（2026-12-22 學習文件 S 項，唔准靜默消失；警告/賣返/鎖死係鐵律）
for marker in ["corruptItem","CORRUPT_EX","CORRUPT_ODDS","corruptArm","sellCorruptOrb","冇得返轉頭","it.corrupted","SAVE.orbs.corrupt",
               "TRIALS","trialSel","trialMul","trialHas","renderTrial","SAVE.trial","data-trial"]:
    check(marker in html, f"corrupt/trial marker {marker}")
check("變垃圾 25%" in html and "專屬詞綴 35%" in html, "corrupt odds published in warning")

# 入門容易精通艱難一批（2026-12-22 Hector 定版）：音效分級/光點引導/等級差打折/新手簡化，唔准靜默消失
for marker in ["dropSound","SND_PAT","sndUnlock","SAVE.sound","guideDraw","hObj","rewardMul","rewardAvg","hDisc","beginner","isNew","等級差打折"]:
    check(marker in html, f"easy-hard marker {marker}")
check('dropSound(e.boss?"boss":it.rarity)' in html, "drop sound wired to loot rarity")
check("S.xpMul*rewardMul()" in html, "xp discount wired")

# 數值平衡一批（2026-12-22 PoE 比例落地，canon Dawn-Numeric-Balance.md，唔准靜默消失）
for marker in ["const NUM=","numStageHp","numPressure","numTaken","buyOrb","data-buy-orb","濁氣"]:
    check(marker in html, f"numeric marker {marker}")
check("Math.pow(NUM.stageHp" in html and "1+S.stageT/105" not in html, "monster hp continuous (no sawtooth)")
check("S.cdMul*=.90;S.dmgMul*=1.12" in html, "mastery card diminishing (+24% DPS not +40%)")

# NPC 營地第九批（2026-12-22 清潔阿姐/補傘，唔准靜默消失；零數值教學）
for marker in ["qingjie","busan","清潔阿姐","補傘","玉光接返手筋"]:
    check(marker in html, f"npc9 marker {marker}")

# NPC 營地第十批（2026-12-22 補鍋/補衫齊補行名冊，唔准靜默消失；零數值教學）
for marker in ["buguo","bushan","補鍋","補衫","修補唔換新"]:
    check(marker in html, f"npc10 marker {marker}")

# codex 第十一批（2026-12-22 天使/惡魔/災難第一批入有名怪池，唔准靜默消失；s:3 第3關起）
for marker in ["beelzebub","abaddon","behemoth","uriel","gochihr","yamata","cherubim","red-dragon","別西卜","大紅龍"]:
    check(marker in html, f"codex11 marker {marker}")
check("filter(m=>!m.s||S.stage>=m.s)" in html, "codex11 stage gate wired")

# codex 第十二批（2026-12-23 天使/惡魔/災難/山海經第二批入有名怪池，唔准靜默消失；s:4 第4關起，燭陰入 boss 輪換）
for marker in ["lilith","fengbo","leviathan","seraphim","baal","kraken","michael","zhuyin","莉莉絲","燭陰"]:
    check(marker in html, f"codex12 marker {marker}")

# codex 第十三批（2026-12-23 codex 第三批入有名怪池，唔准靜默消失；s:5 第5關起，鯤入 boss 輪換）
for marker in ["jiuweihu","kuafu","namazu","perun","asmodeus","tenten-kaikai","thrones","kun","九尾狐","鯤"]:
    check(marker in html, f"codex13 marker {marker}")


# 輸出＋生存雙數值面板（2026-12-23 Hector 批准，唔准靜默消失）
for marker in ["dualPanelHtml","survNum","lootDeltaHtml","hSurv","輸出","生存","有效生命"]:
    check(marker in html, f"dual-panel marker {marker}")
check("Math.max(.25,s.taken)" in html, "survival formula respects 75% resistance cap")
check('class="dual"' in html and "minmax(0,1fr)" in html, "dual panel no-stretch grid")

# 404.html 必須跟部署（冇佢 Pages 對未知路徑 soft-200，assurance public-surfaces 紅；
# 2026-12-20 修：簡單版部署洗走舊 repo 嘅 404.html，呢度釘死唔准再冇）
p404 = Path(__file__).parent / "404.html"
check(p404.exists() and "dawn-404" in p404.read_text(encoding="utf-8", errors="ignore"),
      "404.html exists with dawn-404 stub (deploy must include it)")


# 範本正式化 + 5v5 論劍台/生死台（2026-12-23 Hector grill 後自動開工，唔准靜默消失）
for marker in ["TEMPLATES","tplProfile","範本・","定位：","normAlloc","normBudget","pvpStart5","pvpEnd5","lun5","sheng5","論劍台","生死台","玉壇守衛","SAVE.pvp.lun","SAVE.pvp.sheng","__sim5"]:
    check(marker in html, f"template/5v5 marker {marker}")
check(html.count("alloc:[") == 10, f"10 template allocs ({html.count('alloc:[')})")
check("歸一化：總量=100" in html, "normalisation budget total pinned 100")
check("刷怪" in html and "拆怪" not in html, "terminology 刷怪 not 拆怪")
check("唔賣數值" in html, "no cash-bought stats boundary in game copy")


# 營地主頁 + /about（2026-12-23 §11 實施，唔准靜默消失）
for marker in ['id="camp"','id="campDock"','id="campPlay"','campSwitch','openView','showCamp',
               "繼續夜獵","開始第一場","campDot","dataset.dock"]:
    check(marker in html, f"camp-home marker {marker}")
for dock in ["刷怪","論劍台","生死台","裝備","營地"]:
    check(f'n:"{dock}"' in html, f"dock entry {dock}")
check("#camp{position:fixed;inset:0;overflow:hidden" in html, "camp root zero-scroll scene")
check("SAVE.lastCls" in html, "camp class persists additive")
about_p = d / "about.html"
check(about_p.exists(), "about.html exists")
if about_p.exists():
    about = about_p.read_text(encoding="utf-8", errors="replace")
    for prop in ["og:title","og:description","og:type","og:url","og:site_name",
                 "og:image","og:image:width","og:image:height","og:image:alt"]:
        check(f'property="{prop}"' in about, f"about meta {prop}")
    check('name="twitter:card" content="summary_large_image"' in about, "about twitter card")
    check('href="/"' in about, "about play entry into game")
    check("Calgary" not in about and "卡加利" not in about, "about no Calgary")


# 命中判定 + 魂核（2026-12-23 Hector：地面圓真相 + 玩家只中魂核，唔准靜默消失）
for marker in ["const HIT=","groundRing","projDraw","HIT.core","drawCore","魂核","擦彈","aoeRaw","S.graze"]:
    check(marker in html, f"hit/core marker {marker}")
check("core:5" in html, "soul core radius pinned HIT.core=5 (drawn radius = true radius)")
check("qd0<HIT.core+q.r" in html, "enemy projectile damage is core-only")
check("e.r+(tx===p.x&&ty===p.y?HIT.core+2:13)" in html, "monster contact checks core")
check(html.count("HIT.bossCone")>=2 and html.count("HIT.bomber")>=2,
      "telegraph radius = damage radius (boss cone / bomber single constant)")
check("r:78*S.aoeMul" in html and "aoeRaw(z.x,z.y,z.r" in html,
      "meteor telegraph radius = damage radius")
check("o===PVP.me&&!PVP.sim?HIT.core+q.r" in html, "pvp human core-only")
check("o.isMe&&!CAGE.sim?HIT.core+q.r" in html, "cage human core-only")

# 平衡 instrumentation（hits-per-cast / CC-uptime，唔准靜默消失）
for marker in ["hitsPerCast","skillHitsPerCast","splashPerCast","ccDealtPerGame","ccUptimePct","healPerGame","stat:{casts"]:
    check(marker in html, f"balance instrumentation marker {marker}")

# 100 人困獸鬥（2026-12-23，唔准靜默消失）
for marker in ["cageStart","cageUpdate","cageDraw","cageEnd","SAVE.cage","__simCage","__cage",
               "CAGE_ZONE","困獸鬥","最後困獸圈","分散刷怪"]:
    check(marker in html, f"cage marker {marker}")
check('n:"困獸鬥"' in html, "dock entry 困獸鬥")
check("CAGE.pr.length<140" in html, "cage projectile cap 140")
check("dist(f,me)>950" in html, "cage far-AI LOD simplification")

# 十職業剪影（重用 paper-doll pixel 語言，每職業 distinct map）
for cid in ["summoner","plague","storm","frost","pyro","shadow","guardian","ranger","priest","chrono"]:
    check(f"{cid}:[" in html, f"silhouette map {cid}")
import hashlib
spr_section = html.split("const CLASS_SPR={",1)[1].split("};",1)[0] if "const CLASS_SPR={" in html else ""
maps = re.findall(r'(summoner|plague|storm|frost|pyro|shadow|guardian|ranger|priest|chrono):\[((?:"[^"]*",?)+)\]', spr_section)
hashes = {hashlib.md5(m[1].encode()).hexdigest() for m in maps}
check(len(maps) == 10 and len(hashes) == 10, f"10 distinct silhouette maps ({len(maps)} maps, {len(hashes)} distinct)")
for marker in ["CLASS_SPR","classSprite","drawClassSprite","paper-doll"]:
    check(marker in html, f"silhouette system marker {marker}")

# Poteto budget gate (2026-12-28): first download gz <=200KB, stretch 124KB; 超 = fail
import gzip as _gz
_gz_size=len(_gz.compress(html.encode("utf-8"),9))
check(_gz_size<=200_000,f"Poteto budget: index.html gz {_gz_size} <= 200KB (stretch 124KB)")
for marker in ["tipQueue","tipPump","S.caveOpen","Boss 洞穴","xpNext:25","summoner:{","elite?5:1","⏱ 時間","☠ 擊殺","✨ 經驗","initSeed","rngSpawn","rngLoot","shareChallenge","嚴謹挑戰","寬鬆挑戰"]:
    check(marker in html,f"poteto marker {marker}")
check('showTip("stage","🏁 打贏 boss' not in html,"no consecutive tutorial at start")

print(f"\n{'GATE PASS — 可以部署' if not fails else f'GATE FAIL — 擋部署，{len(fails)} 項唔過'}")
sys.exit(1 if fails else 0)
