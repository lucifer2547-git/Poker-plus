import XCTest

/// 在真的 iOS 模拟器里走一遍主流程：记牌、杀掉重开、右滑返回、注册、发帖、系统分享面板、中英文。
/// 服务器用本机的测试服务器，见 .github/workflows/ios.yml。
final class AppUITests: XCTestCase {
    let app = XCUIApplication()
    override func setUp() { continueAfterFailure = false }

    private func open(_ lang: String = "en", _ locale: String = "en_US") {
        app.launchArguments = ["-AppleLanguages", "(\(lang))", "-AppleLocale", locale]; app.launch()
    }
    private func shot(_ name: String) {
        Thread.sleep(forTimeInterval: 0.9)
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a)
    }
    /// 网页里的按钮和链接都按名字找
    private func el(_ label: String, _ begins: Bool = false) -> XCUIElement {
        let p = NSPredicate(format: begins ? "label BEGINSWITH %@" : "label == %@", label)
        let b = app.webViews.buttons.matching(p).firstMatch; if b.exists { return b }
        let l = app.webViews.links.matching(p).firstMatch; if l.exists { return l }
        return app.webViews.descendants(matching: .any).matching(p).firstMatch
    }
    private func see(_ label: String, _ begins: Bool = false, _ t: TimeInterval = 15, file: StaticString = #filePath, line: UInt = #line) {
        let end = Date().addingTimeInterval(t)
        while Date() < end { if el(label, begins).exists { return }; Thread.sleep(forTimeInterval: 0.3) }
        shot("missing"); let all = app.webViews.descendants(matching: .any).allElementsBoundByIndex.prefix(80).map { $0.label }.filter { !$0.isEmpty }.joined(separator: " | "); XCTFail("没看到：\(label) ←→ \(all.replacingOccurrences(of: "\n", with: " "))", file: file, line: line)
    }
    private func tap(_ label: String, _ begins: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
        see(label, begins, file: file, line: line); el(label, begins).tap(); Thread.sleep(forTimeInterval: 0.5)
    }
    private func hand(_ text: String) {
        tap("Log a hand"); tap("Text"); let t = app.webViews.textViews.firstMatch; XCTAssertTrue(t.waitForExistence(timeout: 10)); t.tap(); t.typeText(text)
        shot("text"); if app.keyboards.count > 0 { app.webViews.firstMatch.swipeDown() }
        tap("Save"); see("Share this hand")
    }

    func test1Main() {
        open(); see("Log a hand"); shot("01-first-open")
        hand("6max 1/2 stack 200 hero BTN AhKh\nCO raise 6, hero raise 18, CO call\nflop Kd7c2h CO check, hero bet 20, CO call\nturn Ts CO check, hero bet 40, CO call\nriver 3h CO all in, hero call\nCO 7d7s")
        shot("02-hand")
        // 右滑返回：应该离开这手牌，回到上一页
        let w = app.windows.firstMatch
        w.coordinate(withNormalizedOffset: CGVector(dx: 0.0, dy: 0.5)).press(forDuration: 0.05, thenDragTo: w.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
        see("Recent"); shot("03-list")
        // 杀掉再打开，牌还在
        app.terminate(); open(); see("Recent"); XCTAssertFalse(app.webViews.staticTexts["No hands yet"].exists, "杀掉重开后牌谱丢了"); shot("04-reopen")
        // 注册
        tap("Profile"); shot("05-profile"); tap("Log in or sign up"); tap("New here? Sign up")
        let email = app.webViews.textFields["Email"]; XCTAssertTrue(email.waitForExistence(timeout: 8)); email.tap(); email.typeText("ui\(Int(Date().timeIntervalSince1970))@x.co")
        let pw = app.webViews.secureTextFields.firstMatch; pw.tap(); pw.typeText("password1"); shot("06-signup")
        pw.typeText("\n"); Thread.sleep(forTimeInterval: 3); shot("07-signed-up")
        app.terminate(); open(); tap("Profile"); see("My posts"); shot("08-still-logged-in")
        // 发帖
        tap("Hands"); tap("Hero", true); shot("09-open-hand")
    }
    func test2Chinese() { open("zh-Hans", "zh_CN"); see("最近"); shot("20-zh") }
}
