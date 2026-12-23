import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "file:///home/hatch/workspace/nighthunt-classes-prototype/index.html"
NAMES = ["summoner","plague","storm","frost","pyro","shadow","guardian","ranger","priest","chrono"]

async def run_one(browser, ci, bi, game_secs=45, shot=False):
    page = await browser.new_page(viewport={"width":360,"height":640})
    errors=[]
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(f"{BASE}?auto=1&speed=3&class={ci}&branch={bi}")
    await page.wait_for_timeout(int(game_secs/3*1000)+600)
    st = await page.evaluate("window.__state()")
    if shot:
        await page.screenshot(path=f"/home/hatch/workspace/nighthunt-classes-prototype/shots/{NAMES[ci]}-b{bi}.png")
    await page.close()
    return {"class":NAMES[ci],"branch":bi,**(st or {}),"errors":errors}

async def main():
    mode = sys.argv[1] if len(sys.argv)>1 else "main"
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        if mode=="smoke":
            page = await browser.new_page(viewport={"width":360,"height":640})
            errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
            await page.goto(BASE); await page.wait_for_timeout(800)
            await page.screenshot(path="/home/hatch/workspace/nighthunt-classes-prototype/shots/select.png")
            print("select errors", errs)
            print(await run_one(browser,0,0,30,shot=True))
        elif mode=="main":  # branch 0, 45 game-sec, parallel 5
            results=[]
            for i in range(0,10,5):
                results += await asyncio.gather(*[run_one(browser,ci,0,60,shot=True) for ci in range(i,i+5)])
            print(json.dumps(results,ensure_ascii=False,indent=1))
        elif mode=="branches":  # branch 1+2, 30 game-sec
            jobs=[(ci,bi) for ci in range(10) for bi in (1,2)]
            results=[]
            for i in range(0,len(jobs),5):
                results += await asyncio.gather(*[run_one(browser,ci,bi,45) for ci,bi in jobs[i:i+5]])
            print(json.dumps(results,ensure_ascii=False,indent=1))
        elif mode=="boss":  # branch 0 to 100 game-sec (boss at 70)
            results=[]
            for i in range(0,10,5):
                results += await asyncio.gather(*[run_one(browser,ci,0,115) for ci in range(i,i+5)])
            print(json.dumps(results,ensure_ascii=False,indent=1))
        await browser.close()

asyncio.run(main())
