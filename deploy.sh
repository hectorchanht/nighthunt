#!/usr/bin/env bash
# 夜獵簡單版一鍵部署：gate → staging（index+og+404+play/index）→ 正式+鏡像 → live 驗證
# 用法：bash deploy.sh   （要用 pagesdeploy venv python，系統 python3 冇 blake3）
set -euo pipefail
cd "$(dirname "$0")"
python3 gate.py
STAGE="$(mktemp -d /tmp/nh-stage.XXXXXX)"
cp index.html og.png 404.html "$STAGE/"
mkdir -p "$STAGE/about" "$STAGE/shots" && cp about.html "$STAGE/about/index.html"
cp shots/camp-home-320.png shots/lun5-match-320.png shots/template-card-320.png "$STAGE/shots/"
mkdir -p "$STAGE/play" && cp index.html "$STAGE/play/index.html"
~/workspace/venvs/pagesdeploy/bin/python ~/workspace/pages-deploy-dir.py nighthunt "$STAGE"
~/workspace/venvs/pagesdeploy/bin/python ~/workspace/pages-deploy-dir.py nighthunt-simple "$STAGE"
sleep 5
for u in https://nighthunt.dawnstudio.app/ https://nighthunt.dawnstudio.app/play/ https://nighthunt-simple.pages.dev/ https://nighthunt.dawnstudio.app/about/; do
  echo "== $u"
  curl -s "$u" | grep -o "campDock\|繼續夜獵\|入去玩\|lilith\|zhuyin\|jiuweihu\|kuafu\|namazu\|perun\|asmodeus\|tenten-kaikai\|thrones\|kun\|beelzebub\|red-dragon\|buguo\|bushan\|corruptItem\|renderTrial\|dropSound\|guideDraw\|rewardMul\|等級差打折" | sort | uniq -c
done
echo "未知路徑應真 404："; curl -s -o /dev/null -w "%{http_code}\n" https://nighthunt-simple.pages.dev/no-such-page-xyz
echo "DEPLOY DONE — 之後 purge dawnstudio.app zone cache 再驗一次（見 AGENTS purge recipe）"
