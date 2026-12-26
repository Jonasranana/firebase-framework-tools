import AuthenticationServices
import CryptoKit
import FirebaseCore
import UIKit

/// Connexion Google dans la fenêtre sécurisée de l'iPhone : Google la refuse à l'intérieur d'une appli.
/// Rend le jeton d'identité, que la page échange contre la session du CRM.
@MainActor
final class ConnexionGoogle: NSObject, ASWebAuthenticationPresentationContextProviding {
    private var session: ASWebAuthenticationSession?

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first ?? ASPresentationAnchor()
    }

    private func hasard() -> String { base64(Data((0..<32).map { _ in UInt8.random(in: 0...255) })) }
    private func base64(_ d: Data) -> String {
        d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }

    func connecter() async throws -> String {
        guard let client = FirebaseApp.app()?.options.clientID else { throw Erreur("Connexion Google non configurée.") }
        let schema = client.split(separator: ".").reversed().joined(separator: ".")
        let retour = "\(schema):/oauth2redirect"
        let secret = hasard(), etat = hasard()

        var u = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        u.queryItems = [
            .init(name: "client_id", value: client), .init(name: "redirect_uri", value: retour),
            .init(name: "response_type", value: "code"), .init(name: "scope", value: "openid email profile"),
            .init(name: "code_challenge", value: base64(Data(SHA256.hash(data: Data(secret.utf8))))),
            .init(name: "code_challenge_method", value: "S256"), .init(name: "state", value: etat),
            .init(name: "prompt", value: "select_account"),
        ]
        let page: URL = try await withCheckedThrowingContinuation { c in
            let s = ASWebAuthenticationSession(url: u.url!, callbackURLScheme: schema) { url, e in
                if let url { c.resume(returning: url) } else {
                    c.resume(throwing: (e as? ASWebAuthenticationSessionError)?.code == .canceledLogin ? Erreur("annule") : e ?? Erreur("Connexion impossible."))
                }
            }
            s.presentationContextProvider = self
            session = s
            if !s.start() { c.resume(throwing: Erreur("Connexion impossible.")) }
        }
        session = nil
        let q = URLComponents(url: page, resolvingAgainstBaseURL: false)?.queryItems ?? []
        guard q.first(where: { $0.name == "state" })?.value == etat, let code = q.first(where: { $0.name == "code" })?.value else { throw Erreur("Connexion refusée par Google.") }

        var r = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
        r.httpMethod = "POST"
        r.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        let permis = CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~")
        r.httpBody = ["client_id": client, "code": code, "code_verifier": secret, "grant_type": "authorization_code", "redirect_uri": retour]
            .map { "\($0)=\($1.addingPercentEncoding(withAllowedCharacters: permis)!)" }.joined(separator: "&").data(using: .utf8)
        let (d, _) = try await URLSession.shared.data(for: r)
        guard let id = (try JSONSerialization.jsonObject(with: d) as? [String: Any])?["id_token"] as? String else { throw Erreur("Google n'a pas confirmé la connexion.") }
        return id
    }
}
