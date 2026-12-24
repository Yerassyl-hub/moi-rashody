import SwiftUI
import UIKit
import UserNotifications

/// Two screens with made-up words, for one question: what do Apple's Shortcuts see when an app keeps its screen from being photographed?
/// MODE: open     usual labels
///       inside   the words stand inside the view that iOS leaves out of pictures
///       window   the whole window does
///       drawn    the words are only a drawing, open to everybody
///       rows80   so many small labels besides, all in sight: how much may a command send, and when does Apple ask again?
@main struct BankApp: App {
    var body: some Scene { WindowGroup { Shown().ignoresSafeArea() } }
}

struct Shown: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> Screen { Screen() }
    func updateUIViewController(_ c: Screen, context: Context) {}
}

final class Screen: UIViewController {
    let mode = ProcessInfo.processInfo.environment["MODE"] ?? "open", words = UILabel(), box = UIView(), secret = UITextField()
    var paid = 0
    static let paper = "Платеж успешно совершен\n1 250 ₸\nMagnum\n№ чека QR11256705881\nДата и время %@\nИИН/БИН продавца 000000000000\nФИО покупателя Иван И.\nОплачено с карты *0000"

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        words.numberOfLines = 0; words.font = .systemFont(ofSize: 24); words.textAlignment = .center
        box.frame = view.bounds; box.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        if mode == "inside", let canvas = canvas() { canvas.frame = view.bounds; canvas.isUserInteractionEnabled = true; canvas.autoresizingMask = box.autoresizingMask; view.addSubview(canvas); canvas.addSubview(box) } else { view.addSubview(box) }
        let state = UILabel(); state.text = "режим \(mode)"; state.font = .systemFont(ofSize: 13); state.textColor = .secondaryLabel
        let rows = UIStackView(arrangedSubviews: [words, button("Оплатить") { [weak self] in self?.pay() }, button("Назад") { [weak self] in self?.ask() },
                                                  button("Чек файлом") { [weak self] in self?.share("pdf") }, button("Чек картинкой") { [weak self] in self?.share("png") }, button("Чек текстом") { [weak self] in self?.share("txt") }, state])
        if mode.hasPrefix("rows"), let n = Int(mode.dropFirst(4)) {
            for i in 0..<n { let l = UILabel(), y = i / 4; l.text = "Строка \(i + 1)"; l.font = .systemFont(ofSize: 7); l.frame = CGRect(x: 10 + CGFloat(i % 4) * 96, y: CGFloat(y < 20 ? 64 + y * 9 : 470 + y * 9), width: 94, height: 9); box.addSubview(l) }
        }
        rows.axis = .vertical; rows.spacing = 14; rows.translatesAutoresizingMaskIntoConstraints = false; box.addSubview(rows)
        NSLayoutConstraint.activate([rows.centerYAnchor.constraint(equalTo: box.centerYAnchor), rows.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 24), rows.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -24)])
        ask()
        if mode == "notify" { UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in } }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard mode == "window", secret.superview == nil, let w = view.window else { return }
        secret.isSecureTextEntry = true; w.addSubview(secret); w.layer.superlayer?.addSublayer(secret.layer); secret.layer.sublayers?.last?.addSublayer(w.layer)
    }

    func canvas() -> UIView? { secret.isSecureTextEntry = true; return secret.subviews.first { String(describing: type(of: $0)).contains("CanvasView") } ?? secret.subviews.first }
    func button(_ title: String, _ act: @escaping () -> Void) -> UIButton { UIButton(configuration: .bordered(), primaryAction: UIAction(title: title) { _ in act() }) }
    func show(_ s: String) {
        guard mode == "drawn" else { words.text = s; return }
        let a = NSMutableAttributedString(string: s, attributes: [.font: UIFont.systemFont(ofSize: 24)]), size = a.boundingRect(with: CGSize(width: 330, height: 900), options: .usesLineFragmentOrigin, context: nil).size
        let pic = NSTextAttachment(); pic.image = UIGraphicsImageRenderer(size: size).image { _ in a.draw(with: CGRect(origin: .zero, size: size), options: .usesLineFragmentOrigin, context: nil) }
        words.attributedText = NSAttributedString(attachment: pic); words.isAccessibilityElement = false
    }
    func ask() { show("Оплата по QR\n1 250 ₸\nMagnum") }
    func pay() { paid += 1; show("Платеж успешно совершен\n\(paid == 1 ? "1 250" : "\(paid) 000") ₸\nMagnum") }

    func share(_ kind: String) {
        let when = DateFormatter(); when.dateFormat = "dd.MM.yyyy HH:mm"
        let text = String(format: Self.paper, when.string(from: Date())), font: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 20), .foregroundColor: UIColor.black], page = CGRect(x: 0, y: 0, width: 420, height: 420)
        let draw = { (text as NSString).draw(in: page.insetBy(dx: 24, dy: 24), withAttributes: font) }, file = FileManager.default.temporaryDirectory.appendingPathComponent("Чек.\(kind)")
        var item: Any = text
        if kind == "pdf" { try? UIGraphicsPDFRenderer(bounds: page).pdfData { $0.beginPage(); draw() }.write(to: file); item = file }
        if kind == "png" { item = UIGraphicsImageRenderer(bounds: page).image { UIColor.white.setFill(); $0.fill(page); draw() } }
        present(UIActivityViewController(activityItems: [item], applicationActivities: nil), animated: true)
    }
}
