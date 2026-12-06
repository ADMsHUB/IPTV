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
                    ADMxTVWebView(url: url)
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
        }
    }
}

final class WebServerHolder: ObservableObject {
    @Published var entryURL: URL?
    private var server: LocalWebServer?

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

    deinit {
        server?.stop()
    }
}

struct ADMxTVWebView: UIViewRepresentable {
    let url: URL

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
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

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
