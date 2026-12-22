import XCTest

/// Walks through Apple's own apps by the steps it finds in /tmp/probe/steps.txt and keeps a picture and the tree of elements of every screen it is told to.
/// A missing button is written down and skipped: the next `snap` then shows what is there instead.
final class Probe: XCTestCase {
    let dir = "/tmp/probe/"
    var app = XCUIApplication(bundleIdentifier: "com.apple.shortcuts")
    var patience: TimeInterval = 5                                          // how long `tap` waits; a Mac that has just booted needs much more

    func say(_ s: String) {
        print("PROBE", s)
        if let h = FileHandle(forWritingAtPath: dir + "log.txt") { h.seekToEndOfFile(); h.write((s + "\n").data(using: .utf8)!); h.closeFile() }
    }

    func find(_ words: [String], _ wait: TimeInterval) -> XCUIElement? {
        let end = Date().addingTimeInterval(wait)
        var hidden: XCUIElement?                                            // is there, but has to be scrolled to: tap() does it
        repeat {
            for exact in [true, false] {
                for w in words {
                    let p = exact ? NSPredicate(format: "label ==[c] %@ OR identifier == %@ OR placeholderValue ==[c] %@", w, w, w) : NSPredicate(format: "label BEGINSWITH[c] %@", w)
                    let q = app.descendants(matching: .any).matching(p)
                    for i in 0..<min(q.count, 6) { let e = q.element(boundBy: i); guard e.exists else { continue }; if e.isHittable { return e }; hidden = hidden ?? e }
                }
            }
            usleep(300_000)
        } while Date() < end && hidden == nil
        return hidden
    }

    /// Waits for the next steps.txt until there is a file `quit`, so that the simulator and this test start only once.
    func testSteps() {
        continueAfterFailure = true
        let files = FileManager.default
        while !files.fileExists(atPath: dir + "quit") {
            guard let text = try? String(contentsOfFile: dir + "steps.txt", encoding: .utf8) else { usleep(150_000); continue }
            try? files.removeItem(atPath: dir + "steps.txt")
            walk(text.split(separator: "\n").map(String.init))
            files.createFile(atPath: dir + "done", contents: nil)
        }
    }

    func walk(_ steps: [String]) {
        for step in steps where !step.hasPrefix("#") {
            let (what, rest) = (String(step.prefix { $0 != " " }), String(step.drop { $0 != " " }.dropFirst()))
            let words = rest.components(separatedBy: " | ")
            switch what {
            case "app": app = rest == "own" ? XCUIApplication() : XCUIApplication(bundleIdentifier: rest)
            case "launch": app.launch(); sleep(2)
            case "activate": app.activate(); sleep(1)
            case "wait": usleep(UInt32((Double(rest) ?? 1) * 1_000_000))
            case "patience": patience = Double(rest) ?? 5
            case "see": say(find(words, patience).map { "sees «\($0.label)» \($0.frame)" } ?? "NOT FOUND \(rest)")
            case "tap", "try":                                                   // `tap A | B | @0.9,0.95`: if there is no such button, that place of the screen
                let place = words.last!.hasPrefix("@") ? words.last!.dropFirst().split(separator: ",").compactMap { Double($0) } : []
                if let e = find(place.isEmpty ? words : words.dropLast(), what == "tap" ? patience : 1) {
                    for _ in 0..<40 where !e.isEnabled { usleep(250_000) }
                    say("\(step)  ->  \(e.elementType.rawValue) «\(e.label)» \(e.frame)"); e.tap(); usleep(700_000)
                } else if place.count == 2 { say("NO BUTTON \(rest), taps the place"); app.coordinate(withNormalizedOffset: CGVector(dx: place[0], dy: place[1])).tap(); usleep(700_000)
                } else { say("\(what == "tap" ? "NOT FOUND" : "no") \(rest)") }
            case "long":
                if let e = find(words, patience) { say("\(step)  ->  «\(e.label)»"); e.press(forDuration: 1.2); usleep(700_000) } else { say("NOT FOUND \(rest)") }
            case "switch":
                let all = app.switches.allElementsBoundByIndex
                say("switches \(all.map { "\($0.label)=\($0.value ?? "") \($0.frame)" })")
                if let i = Int(rest), i < all.count { all[i].tap(); usleep(700_000) }
            case "home": XCUIDevice.shared.press(.home); sleep(1)
            case "front":                                                        // which of the apps we deal with is on the screen
                let all = ["com.apple.springboard", "com.apple.webapp", "com.apple.mobilesafari", "com.apple.SafariViewService", "com.apple.shortcuts", "kz.yera.bank"]
                say("front \(all.filter { XCUIApplication(bundleIdentifier: $0).state == .runningForeground })")
            case "lock":
                let key = NSSelectorFromString("pressLockButton")
                if XCUIDevice.shared.responds(to: key) { XCUIDevice.shared.perform(key) } else { say("no lock button") }
                sleep(1)
            case "ls":
                for e in app.descendants(matching: .any).allElementsBoundByIndex.prefix(400) where !e.label.isEmpty { say("  \(e.elementType.rawValue) «\(e.label.prefix(90))» \(e.value.map { "= \($0)".prefix(60) } ?? "") \(Int(e.frame.midX)),\(Int(e.frame.midY))") }
            case "xy":
                let n = rest.split(separator: " ").compactMap { Double($0) }
                app.coordinate(withNormalizedOffset: CGVector(dx: n[0], dy: n[1])).tap(); usleep(700_000)
            case "field":
                let all = [app.searchFields, app.textFields, app.textViews].flatMap { $0.allElementsBoundByIndex }.filter { $0.isHittable }
                say("fields \(all.map { "\($0.label)/\($0.placeholderValue ?? "")" })"); all.first?.tap(); usleep(700_000)
            case "type", "enter":                                                // typing with nothing in focus would end the whole test
                let focus = app.descendants(matching: .any).matching(NSPredicate(format: "hasKeyboardFocus == true")).firstMatch
                if focus.waitForExistence(timeout: 2) { focus.typeText(what == "type" ? rest : "\n"); usleep(700_000) } else { say("no focus to type in") }
            case "swipe": rest == "down" ? app.swipeDown() : app.swipeUp()
            case "snap":
                try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: dir + "new/" + rest + ".png"))
                try? app.debugDescription.write(toFile: dir + "new/" + rest + ".txt", atomically: true, encoding: .utf8); say("snap \(rest)")
            default: say("?? \(step)")
            }
        }
    }
}
