# Poteto queue（2026-12-28 audit 後）
Owner: Emma。Classic mainline 未動（sealed 唔覆寫）；simple mirror 已落第一刀。
1. Classic 體積：code gz 3,768KB（budget 18.8x）+ logo 1,334KB 顯示 84px。下一步：logo/avatar 程序化或縮圖、JS lazy split 評估、budget gate 入 classic CI（先報告後 fail，唔好即刻紅晒）。
2. Classic 教學：刪手勢輪播 interval、教學間隔 1.2s→8s、NH-TUT-PAUSE 死鎖風險唔好咁上（未 commit 改動，Hector/owner 確認先）。
3. Classic boss 密度：wave1 五巢加等級閘（Lv>=5）、中心 320 內巢封印、醒後 leash 回巢。
4. Classic 描述：ds 中位 44 字、p90 89 字；加一句+數字 lint，長描述摺疊。
5. Hot path：classic 每 frame >=8 條 filter allocation；.hot 檢查先報告清單，pool 真零 allocation。
6. Seed port 入 classic：simple 已有 rng streams（map/spawn/loot/event）+ strict/open；classic 要先抽 sim 隨機入口，163 處 Math.random 分批。
7. fps 500 entities：classic cap 100、simple cap 84；要量 500 先起 headless harness，唔估。
