import SafariServices
import UIKit
import WebKit

final class EcranCRM: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply, WKDownloadDelegate {
    private static let site = "https://ip5energie.fr"
    private static let bleu = UIColor(red: 0x17 / 255, green: 0x3a / 255, blue: 0x5e / 255, alpha: 1)
    private var page: WKWebView!
    private let attente = UIActivityIndicatorView(style: .large)
    private let logo = UIImageView(image: UIImage(named: "Logo"))
    private let panne = UIStackView()
    private let google = ConnexionGoogle()
    private var fichiers: [ObjectIdentifier: URL] = [:]
    private var chemin = "/admin"

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = Self.bleu
        let c = WKWebViewConfiguration()
        c.allowsInlineMediaPlayback = true
        c.applicationNameForUserAgent = "Version/17.0 Mobile/15E148 Safari/604.1 IP5CRM-iOS/1"
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "ip5")
        #if targetEnvironment(simulator)
        // Captures d'écran (iPhone simulé seulement, absent de la vraie appli) : clients inventés, page demandée au lancement.
        let essai = ProcessInfo.processInfo.environment
        if let p = essai["CRM_PAGE"] {
            chemin = p
            c.userContentController.addUserScript(.init(source: "localStorage.setItem('crm-demo','1');localStorage.setItem('admin-menu-compact','1');localStorage.setItem('crm-tel-glisse-vu','9')", injectionTime: .atDocumentStart, forMainFrameOnly: true))
            // La page dit elle-même quand elle est prête (essai toutes les 2 s) ; un fichier « pret » prévient alors le script des captures.
            Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] t in
                self?.page.evaluateJavaScript(essai["CRM_PRET"] ?? "false") { r, _ in
                    guard r as? Bool == true, t.isValid else { return }
                    t.invalidate()
                    DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
                        try? Data().write(to: FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("pret"))
                    }
                }
            }
        }
        #endif
        page = WKWebView(frame: .zero, configuration: c)
        page.navigationDelegate = self
        page.uiDelegate = self
        page.allowsBackForwardNavigationGestures = true
        page.scrollView.contentInsetAdjustmentBehavior = .never
        page.isOpaque = false
        page.backgroundColor = .white
        page.isHidden = true
        attente.color = .white
        attente.startAnimating()
        preparerPanne()
        for v in [logo, page!, attente, panne] as [UIView] {
            v.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(v)
        }
        NSLayoutConstraint.activate([
            page.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            page.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            page.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            page.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor),
            logo.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            logo.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            attente.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            attente.centerYAnchor.constraint(equalTo: view.centerYAnchor, constant: 110),
            panne.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            panne.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            panne.widthAnchor.constraint(equalToConstant: 280),
        ])
        charger()
    }

    private func preparerPanne() {
        let t = UILabel()
        t.text = "Pas de connexion internet"
        t.font = .systemFont(ofSize: 20, weight: .bold)
        t.textColor = .white
        t.textAlignment = .center
        var b = UIButton.Configuration.filled()
        b.title = "Réessayer"
        b.baseBackgroundColor = UIColor(red: 0xf9 / 255, green: 0x73 / 255, blue: 0x16 / 255, alpha: 1)
        b.cornerStyle = .capsule
        b.contentInsets = .init(top: 14, leading: 24, bottom: 14, trailing: 24)
        panne.axis = .vertical
        panne.spacing = 20
        panne.isHidden = true
        panne.addArrangedSubview(t)
        panne.addArrangedSubview(UIButton(configuration: b, primaryAction: UIAction { [weak self] _ in self?.charger() }))
    }

    private func charger() {
        panne.isHidden = true
        logo.isHidden = false
        attente.startAnimating()
        guard let u = URL(string: Self.site + chemin) else { return }
        page.load(URLRequest(url: u, timeoutInterval: 30))
    }

    func ouvrir(chemin c: String) {
        chemin = c == "/admin" || c.hasPrefix("/admin?") || c.hasPrefix("/admin#") ? c : "/admin"
        if isViewLoaded { charger() }
    }

    func prevenirPage() {
        page?.evaluateJavaScript("window.dispatchEvent(new Event('ip5-notif'))")
    }

    // ── Demandes de la page (client/src/lib/appliIos.ts) ──
    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage, replyHandler fin: @escaping (Any?, String?) -> Void) {
        let o = m.frameInfo.securityOrigin
        guard m.frameInfo.isMainFrame, o.protocol == "https", o.host == "ip5energie.fr", let action = m.body as? String else { return fin(nil, "refus") }
        Task { @MainActor in
            do {
                switch action {
                case "google": fin(try await google.connecter(), nil)
                case "notifs-etat": fin(await Notifications.shared.etat(), nil)
                case "notifs-activer": fin(try await Notifications.shared.activer(), nil)
                case "verrou-etat": fin(Verrou.shared.etat(), nil)
                case "verrou-activer": fin(try await Verrou.shared.regler(true), nil)
                case "verrou-couper": fin(try await Verrou.shared.regler(false), nil)
                default:
                    guard action.hasPrefix("pastille:"), let n = Int(action.dropFirst(9)) else { return fin(nil, "inconnu") }
                    await Notifications.shared.pastille(n)
                    fin("ok", nil)
                }
            } catch { fin(nil, error.localizedDescription) }
        }
    }

    // ── Navigation : l'espace pro reste dans l'appli, le reste s'ouvre à côté ──
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler d: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = a.request.url else { return d(.cancel) }
        if a.shouldPerformDownload { return d(.download) }
        if let f = a.targetFrame, !f.isMainFrame { return d(.allow) }
        if u.host == "ip5energie.fr", u.path.hasPrefix("/admin"), a.targetFrame != nil { return d(.allow) }
        if ["about", "blob"].contains(u.scheme ?? ""), a.targetFrame != nil { return d(.allow) }
        d(.cancel)
        dehors(u)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url, u.scheme != "about" { dehors(u) }
        return nil
    }

    private func dehors(_ u: URL) {
        // Sites web : dans l'appli, avec un bouton « OK ». Téléphone, SMS, mail, WhatsApp, Plans : leur application.
        let applis = ["wa.me", "api.whatsapp.com", "maps.apple.com", "maps.google.com", "maps.app.goo.gl", "calendar.google.com"]
        if ["http", "https"].contains(u.scheme ?? ""), !applis.contains(u.host ?? "") {
            // Notre site ouvert depuis l'appli : sans suivi publicitaire (client/src/lib/accordPub.ts).
            var c = URLComponents(url: u, resolvingAgainstBaseURL: false)
            if u.host == "ip5energie.fr" {
                let deja = c?.queryItems ?? []
                c?.queryItems = deja + [URLQueryItem(name: "appli", value: "1")]
            }
            present(SFSafariViewController(url: c?.url ?? u), animated: true)
        } else if ["http", "https", "tel", "sms", "mailto", "whatsapp", "maps"].contains(u.scheme ?? "") {
            UIApplication.shared.open(u)
        }
    }

    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        attente.stopAnimating()
        page.isHidden = false
    }

    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
        let e = e as NSError
        // -999 : remplacée par une autre page ; 102 : confiée à une autre application.
        if e.code == NSURLErrorCancelled || e.code == 102 { return }
        attente.stopAnimating()
        page.isHidden = true
        logo.isHidden = true
        panne.isHidden = false
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    // ── Fichiers (PDF, Excel, agenda) : enregistrés puis proposés dans la feuille de partage ──
    func webView(_ w: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }

    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename nom: String, completionHandler fin: @escaping (URL?) -> Void) {
        let dossier = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try? FileManager.default.createDirectory(at: dossier, withIntermediateDirectories: true)
        let f = dossier.appendingPathComponent((nom as NSString).lastPathComponent)
        fichiers[ObjectIdentifier(d)] = f
        fin(f)
    }

    func downloadDidFinish(_ d: WKDownload) {
        guard let f = fichiers.removeValue(forKey: ObjectIdentifier(d)) else { return }
        let p = UIActivityViewController(activityItems: [f], applicationActivities: nil)
        p.popoverPresentationController?.sourceView = view
        p.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        present(p, animated: true)
    }

    func download(_ d: WKDownload, didFailWithError e: Error, resumeData: Data?) {
        fichiers.removeValue(forKey: ObjectIdentifier(d))
        message("Le fichier n'a pas pu être téléchargé.") {}
    }

    // ── Messages de la page (alerte, confirmation, saisie) ──
    private func message(_ t: String, fin: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: t, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in fin() })
        montrer(a, sinon: fin)
    }

    private func montrer(_ a: UIAlertController, sinon: @escaping () -> Void) {
        if presentedViewController == nil { present(a, animated: true) } else { sinon() }
    }

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler fin: @escaping () -> Void) {
        message(m, fin: fin)
    }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler fin: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: m, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Annuler", style: .cancel) { _ in fin(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in fin(true) })
        montrer(a) { fin(false) }
    }

    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt m: String, defaultText t: String?, initiatedByFrame f: WKFrameInfo, completionHandler fin: @escaping (String?) -> Void) {
        let a = UIAlertController(title: nil, message: m, preferredStyle: .alert)
        a.addTextField { $0.text = t }
        a.addAction(UIAlertAction(title: "Annuler", style: .cancel) { _ in fin(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in fin(a.textFields?.first?.text ?? "") })
        montrer(a) { fin(nil) }
    }
}
