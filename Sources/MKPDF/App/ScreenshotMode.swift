import AppKit

/// Store screenshots: `open -a "MK PDF" --env MKPDF_SHOT=<screen> file.pdf` opens the file with one screen set up
/// (doc, edit, sign, organize, export, ocr, protect) in a 1600x1000 window (smaller if the screen is). Used by .github/workflows/mac-shots.yml.
enum ScreenshotMode {
    static let screen = ProcessInfo.processInfo.environment["MKPDF_SHOT"]

    @MainActor static func apply(to editor: EditorModel) {
        guard let screen else { return }
        switch screen {
        case "edit": editor.tool = .editContent; editor.panel = .edit; editor.showInspector = true
        case "sign": editor.panel = .fillSign; editor.showInspector = true
        case "organize": editor.organizing = true
        case "export": editor.panel = .export; editor.showInspector = true
        case "ocr": editor.panel = .ocr; editor.showInspector = true
        case "protect": editor.panel = .protect; editor.showInspector = true
        default: editor.showInspector = true
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            guard let window = NSApp.windows.first(where: { $0.isVisible && $0.styleMask.contains(.titled) }) else { return }
            let screen = window.screen?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1600, height: 1000)
            let size = NSSize(width: min(1600, screen.width), height: min(1000, screen.height))
            window.setFrame(NSRect(x: screen.minX, y: screen.maxY - size.height, width: size.width, height: size.height), display: true)
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { editor.zoomToFitWidth() }
        }
    }
}
