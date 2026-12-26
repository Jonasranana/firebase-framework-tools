import LocalAuthentication
import UIKit

/// Verrouillage par Face ID, Touch ID ou le code de l'iPhone. Choisi par chaque personne dans Paramètres, gardé sur l'appareil.
/// Le rideau cache aussi les fiches dans la liste des applis ouvertes.
@MainActor
final class Verrou {
    static let shared = Verrou()
    private static let cle = "verrou"
    private static let repit: TimeInterval = 120 // un appel ou un message WhatsApp ne redemande pas Face ID
    private var rideau: UIWindow?
    private var sortie: Date?
    private var aDemander = false
    private var enCours = false

    private var actif: Bool {
        get { UserDefaults.standard.bool(forKey: Self.cle) }
        set { UserDefaults.standard.set(newValue, forKey: Self.cle) }
    }

    private func moyen() -> String {
        let c = LAContext()
        guard c.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else { return "" }
        switch c.biometryType {
        case .faceID: return "Face ID"
        case .touchID: return "Touch ID"
        default: return "le code de l'appareil"
        }
    }

    // ── Demandes de la page : « oui|Face ID », « non|Face ID » ou « non| » (aucun code sur l'appareil) ──
    func etat() -> String { "\(actif ? "oui" : "non")|\(moyen())" }

    func regler(_ voulu: Bool) async throws -> String {
        guard !moyen().isEmpty else { throw Erreur("Mettez d'abord un code sur cet appareil, dans les Réglages.") }
        guard await reconnaitre(voulu ? "Protéger le CRM sur cet appareil." : "Retirer la protection du CRM.") else { throw Erreur("annule") }
        actif = voulu
        return etat()
    }

    private func reconnaitre(_ raison: String) async -> Bool {
        (try? await LAContext().evaluatePolicy(.deviceOwnerAuthentication, localizedReason: raison)) ?? false
    }

    // ── Vie de l'appli ──
    func ouverture() {
        guard actif else { return }
        baisser()
        aDemander = true
    }

    func enArrierePlan() {
        guard actif else { return }
        if rideau == nil { sortie = Date() }
        baisser()
    }

    func auRetour() {
        guard rideau != nil else { return }
        if let s = sortie, Date().timeIntervalSince(s) >= 0, Date().timeIntervalSince(s) < Self.repit { return lever() }
        aDemander = true
    }

    /// Une seule demande par ouverture : si elle est annulée, le bouton « Déverrouiller » la relance.
    func active() {
        guard aDemander else { return }
        aDemander = false
        demander()
    }

    private func demander() {
        guard !enCours, rideau != nil else { return }
        if moyen().isEmpty { actif = false; return lever() } // code retiré de l'appareil : plus rien à vérifier
        enCours = true
        Task {
            let ok = await reconnaitre("Ouvrir les fiches des clients.")
            enCours = false
            if ok { lever() }
        }
    }

    private func lever() {
        sortie = nil
        rideau?.isHidden = true
        rideau = nil
    }

    private func baisser() {
        guard rideau == nil else { return }
        let e = UIViewController()
        e.view.backgroundColor = UIColor(red: 0x17 / 255, green: 0x3a / 255, blue: 0x5e / 255, alpha: 1)
        var b = UIButton.Configuration.filled()
        b.title = "Déverrouiller"
        b.baseBackgroundColor = UIColor(red: 0xf9 / 255, green: 0x73 / 255, blue: 0x16 / 255, alpha: 1)
        b.cornerStyle = .capsule
        b.contentInsets = .init(top: 14, leading: 24, bottom: 14, trailing: 24)
        let logo = UIImageView(image: UIImage(named: "Logo"))
        let bouton = UIButton(configuration: b, primaryAction: UIAction { [weak self] _ in self?.demander() })
        for v in [logo, bouton] {
            v.translatesAutoresizingMaskIntoConstraints = false
            e.view.addSubview(v)
            v.centerXAnchor.constraint(equalTo: e.view.centerXAnchor).isActive = true
        }
        logo.centerYAnchor.constraint(equalTo: e.view.centerYAnchor).isActive = true
        bouton.bottomAnchor.constraint(equalTo: e.view.safeAreaLayoutGuide.bottomAnchor, constant: -48).isActive = true
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.windowLevel = .alert + 1
        w.rootViewController = e
        w.isHidden = false
        rideau = w
    }
}
