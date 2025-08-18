# Obsidian PDF Ink Plugin

Enable users to open a PDF inside Obsidian and draw/write directly on top of it with freehand pen, shapes, and text.

This plugin provides a custom view that allows you to:
- Open PDF files in a dedicated drawing interface
- Draw freehand with adjustable pen colors and widths
- Annotate PDFs directly within your Obsidian vault
- Save annotations alongside your PDF files

## Features

### Phase 1 (Current)
- ✅ Custom PDF Ink view type
- ✅ Basic drawing canvas with mouse support
- ✅ Pen tool with configurable color and width
- ✅ Settings panel for customization
- ✅ Commands to open PDF Ink view
- ✅ Ribbon icon for quick access

### Planned Features
- PDF rendering with PDF.js
- Annotation persistence in JSON sidecar files
- Undo/redo support
- Eraser tool
- Export annotated PDFs
- Zoom and pan support
- Stylus pressure support
- Multi-page PDF support

## Installation

### From Obsidian Community Plugins
1. Open Obsidian Settings
2. Go to Community Plugins
3. Search for "PDF Ink Plugin"
4. Install and enable the plugin

### Manual Installation
1. Download the latest release
2. Extract the files to your vault's `.obsidian/plugins/pdf-ink-plugin/` folder
3. Enable the plugin in Obsidian Settings

## Usage

### Opening PDF Ink View
1. **Ribbon Icon**: Click the pen icon in the left ribbon
2. **Command Palette**: Use "Open PDF with Ink" command
3. **Context Menu**: Right-click on a PDF file and select "Open with Ink"

### Drawing
- **Mouse**: Click and drag to draw
- **Settings**: Customize pen color and width in plugin settings
- **Tools**: Switch between pen, highlighter, and eraser (coming soon)

### Settings
- **Default Pen Color**: Choose your preferred drawing color
- **Default Pen Width**: Set the default line thickness
- **Default Tool**: Select which tool to start with

## Development

This project uses TypeScript and follows the Obsidian plugin development guidelines.

### Prerequisites
- Node.js 16+
- npm or yarn

### Setup
1. Clone this repository
2. Run `npm install` to install dependencies
3. Run `npm run dev` to start development mode
4. Make changes to `main.ts` and `PDFInkView.ts`
5. Reload Obsidian to test changes

### Building
- `npm run dev` - Development mode with watch
- `npm run build` - Production build

## Technical Details

- **Base**: Obsidian plugin template (TypeScript, esbuild)
- **PDF Rendering**: pdfjs-dist (planned)
- **Drawing Layer**: HTML Canvas API
- **Storage**: JSON sidecar files (planned)
- **Export**: pdf-lib (planned)

## Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

## License

MIT License - see LICENSE file for details.

## Support

If you encounter any issues or have feature requests, please create an issue on GitHub.
