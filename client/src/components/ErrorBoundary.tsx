import React, { Component, type ErrorInfo, type ReactNode } from "react";
import { preparation } from "@/lib/preparation";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  // Panne limitée à une page du CRM : le menu et le reste continuent de marcher.
  page?: boolean;
}

interface State {
  hasError: boolean;
  error: Error | null;
  signalee?: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Nouvelle version en ligne : la page est en train de se recharger, il n'y a pas de panne.
    if (preparation.recharge) return;
    console.error("ErrorBoundary caught an error:", error, errorInfo);
    // CRM : Jonas est prévenu tout seul (lib/pannes.ts).
    if (window.location.pathname.startsWith("/admin"))
      import("@/lib/pannes").then((m) => this.setState({ signalee: m.signalerPanne(error, errorInfo.componentStack ?? "") })).catch(() => {});
  }

  private handleReset = () => {
    try {
      // Nettoie les caches de zoom mobiles ou filtres potentiellement corrompus
      localStorage.removeItem("crm-table-zoom-mobile");
    } catch {}
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      if (preparation.recharge) return null;
      if (this.props.fallback) return this.props.fallback;
      if (this.props.page)
        return (
          <div data-page-en-panne="" className="mx-auto mt-10 max-w-md rounded-xl border border-[#e6eaf2] bg-white p-6 text-center">
            <h2 className="text-base font-bold text-gray-900">Cette page a un problème</h2>
            <p className="mt-1 text-sm text-gray-500">Le reste du CRM marche toujours : vous pouvez ouvrir une autre page dans le menu.</p>
            {this.state.signalee && <p className="mt-2 text-sm font-semibold text-[#15883e]">Le problème est signalé, vous n'avez rien à faire.</p>}
            <button onClick={() => this.setState({ hasError: false, error: null })} className="mt-4 rounded-lg bg-[#1f4b7f] px-4 py-2 text-sm font-bold text-white hover:bg-[#173a5e]">
              Réessayer
            </button>
            {this.state.error?.message && <p className="mt-3 truncate font-mono text-[11px] text-gray-400">{this.state.error.message}</p>}
          </div>
        );

      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-200 p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 text-[#1f4b7f] flex items-center justify-center mx-auto mb-4 font-bold text-xl">
              IP5
            </div>
            <h2 className="text-base font-bold text-gray-900 mb-2">
              Affichage interrompu
            </h2>
            <p className="text-xs text-gray-500 mb-5 leading-relaxed">
              Un problème d'affichage est survenu. Cliquez sur le bouton ci-dessous pour recharger le CRM proprement.
            </p>
            <button
              onClick={this.handleReset}
              className="w-full py-2.5 px-4 bg-[#1f4b7f] hover:bg-[#173a5e] text-white font-semibold text-sm rounded-xl transition shadow-sm"
            >
              Recharger le CRM
            </button>
            {this.state.error?.message && (
              <p className="mt-4 text-[11px] text-gray-400 font-mono truncate">
                {this.state.error.message}
              </p>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
