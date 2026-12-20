import SwiftUI
import UIKit
import WebKit

@main
struct ADMxTVApp: App {
    @StateObject private var holder = WebServerHolder()

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(red: 5.0 / 255.0, green: 8.0 / 255.0, blue: 22.0 / 255.0)
                    .ignoresSafeArea()

                if let url = holder.entryURL {
                    ADMxTVWebView(url: url, holder: holder)
                        .ignoresSafeArea(.container, edges: .bottom)
                } else {
                    VStack(spacing: 12) {
                        ProgressView()
                            .tint(.purple)
                        Text("ADMxTV")
                            .font(.headline.bold())
                            .foregroundColor(.white)
                    }
                }
            }
            .preferredColorScheme(.dark)
            .onOpenURL { incomingURL in
                holder.handleDeepLink(incomingURL)
            }
        }
    }
}

final class WebServerHolder: ObservableObject {
    @Published var entryURL: URL?
    private var server: LocalWebServer?
    weak var webView: WKWebView?

    init() {
        if let wwwURL = Bundle.main.url(forResource: "www", withExtension: nil) {
            let localServer = LocalWebServer(rootDirectory: wwwURL)
            do {
                try localServer.start()
                self.server = localServer
                self.entryURL = localServer.baseURL
            } catch {
                self.entryURL = wwwURL.appendingPathComponent("index.html")
            }
        }
    }

    func handleDeepLink(_ url: URL) {
        guard url.scheme?.lowercased() == "admxtv",
              url.host?.lowercased() == "auth",
              url.path.hasPrefix("/telegram"),
              let components = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
            return
        }
        let items = components.queryItems ?? []
        let code = items.first(where: { $0.name == "code" })?.value ?? ""
        let state = items.first(where: { $0.name == "state" })?.value ?? ""
        let err = items.first(where: { $0.name == "error" })?.value ?? ""
        guard let data = try? JSONSerialization.data(withJSONObject: [code, state, err]),
              let jsonArgs = String(data: data, encoding: .utf8) else {
            return
        }
        let js = "(function(a){if(window.__admxtvOnTelegramCallback){window.__admxtvOnTelegramCallback(a[0],a[1],a[2]);}})(\(jsonArgs));"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    deinit {
        server?.stop()
    }
}

struct ADMxTVWebView: UIViewRepresentable {
    let url: URL
    let holder: WebServerHolder

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.allowsPictureInPictureMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.defaultWebpagePreferences.allowsContentJavaScript = true

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 5.0 / 255.0, green: 8.0 / 255.0, blue: 22.0 / 255.0, alpha: 1.0)
        webView.scrollView.backgroundColor = webView.backgroundColor
        webView.scrollView.bounces = false
        holder.webView = webView
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        holder.webView = uiView
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard navigationAction.navigationType == .linkActivated,
                  let targetURL = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }
            let host = targetURL.host ?? ""
            if host == "127.0.0.1" || host == "localhost" {
                decisionHandler(.allow)
            } else {
                UIApplication.shared.open(targetURL)
                decisionHandler(.cancel)
            }
        }
    }
}
