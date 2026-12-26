import FirebaseCore
import FirebaseMessaging
import UIKit
import UserNotifications

// Application « CRM IP5 » : l'espace pro (ip5energie.fr/admin) en plein écran, avec la
// connexion Google et les notifications de l'iPhone. Les pages viennent du site : une mise
// en ligne du CRM arrive donc dans l'appli sans repasser par Apple.
@main
final class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    var window: UIWindow?
    private let ecran = EcranCRM()

    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        FirebaseApp.configure()
        UNUserNotificationCenter.current().delegate = self
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = ecran
        w.makeKeyAndVisible()
        window = w
        Verrou.shared.ouverture()
        // Notifications déjà acceptées : l'appareil se réinscrit à chaque ouverture (demandé par Apple).
        UNUserNotificationCenter.current().getNotificationSettings { s in
            guard s.authorizationStatus == .authorized else { return }
            DispatchQueue.main.async { application.registerForRemoteNotifications() }
        }
        return true
    }

    func applicationDidEnterBackground(_ a: UIApplication) { Verrou.shared.enArrierePlan() }
    func applicationWillEnterForeground(_ a: UIApplication) { Verrou.shared.auRetour() }
    func applicationDidBecomeActive(_ a: UIApplication) { Verrou.shared.active() }

    // Raccourcis de l'icône (appui long) : « client », « rappels », « formulaire » (project.yml).
    func application(_ application: UIApplication, performActionFor item: UIApplicationShortcutItem, completionHandler fin: @escaping (Bool) -> Void) {
        ecran.ouvrir(chemin: "/admin?raccourci=\(item.type)")
        fin(true)
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        Messaging.messaging().apnsToken = token
        Notifications.shared.appareilPret(nil)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        Notifications.shared.appareilPret(error)
    }

    // Notification reçue appli ouverte : on l'affiche quand même, et la liste « Notifs » se met à jour.
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler fin: @escaping (UNNotificationPresentationOptions) -> Void) {
        ecran.prevenirPage()
        fin([.banner, .list, .sound])
    }

    // Notification touchée : ouvre la fiche ou la bulle concernée.
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler fin: @escaping () -> Void) {
        ecran.ouvrir(chemin: r.notification.request.content.userInfo["url"] as? String ?? "/admin")
        fin()
    }
}

/// Autorisation, puis jeton de l'appareil envoyé au CRM (même circuit que les autres appareils).
final class Notifications {
    static let shared = Notifications()
    private var attente: [(Error?) -> Void] = []

    func appareilPret(_ e: Error?) {
        let a = attente
        attente = []
        a.forEach { $0(e) }
    }

    func etat() async -> String {
        switch await UNUserNotificationCenter.current().notificationSettings().authorizationStatus {
        case .authorized, .provisional, .ephemeral: return "granted"
        case .denied: return "denied"
        default: return "default"
        }
    }

    /// Nombre de notifications non lues, sur l'icône de l'appli.
    func pastille(_ n: Int) async { try? await UNUserNotificationCenter.current().setBadgeCount(max(0, min(n, 999))) }

    @MainActor func activer() async throws -> String {
        guard try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) else { throw Erreur("refus") }
        try await withCheckedThrowingContinuation { (c: CheckedContinuation<Void, Error>) in
            attente.append { e in e.map { c.resume(throwing: $0) } ?? c.resume() }
            UIApplication.shared.registerForRemoteNotifications()
        }
        return try await Messaging.messaging().token()
    }
}

struct Erreur: LocalizedError {
    let texte: String
    init(_ t: String) { texte = t }
    var errorDescription: String? { texte }
}
