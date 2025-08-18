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
- ✅ Highlighter tool with semi-transparent drawing
- ✅ Eraser tool for removing annotations
- ✅ Settings panel for customization
- ✅ Commands to open PDF Ink view
- ✅ Ribbon icon for quick access
- ✅ PDF rendering with PDF.js
- ✅ Annotation persistence and export to PDF

### Drawing Tools

#### ✏️ Pen Tool
- Draw solid lines in any color
- Adjustable line width (1-16 pixels)
- Perfect for precise annotations and signatures

#### 🖍️ Highlighter Tool
- Semi-transparent highlighting for text emphasis
- Automatically thicker lines for better visibility
- Ideal for marking important passages
- **New**: Filled highlighting that covers text areas completely
- **New**: Remembers your preferred color and width for each tool separately
- **New**: Creates proper highlighting effect similar to physical highlighters
- **New**: High-contrast highlighting with 30% opacity for maximum readability

#### 🧽 Eraser Tool
- Click on any annotation to remove it
- Intelligent detection of nearby lines
- Works with both pen and highlighter annotations

### Planned Features
- Undo/redo support
- Zoom and pan support
- Stylus pressure support
- Multi-page PDF support
- Shape tools (rectangles, circles, arrows)
- Text annotations
- Layer management
- Annotation search and filtering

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
- **Pen Tool**: Draw with solid lines in any color and width
- **Highlighter Tool**: Draw semi-transparent highlights for text emphasis
- **Eraser Tool**: Remove annotations by clicking on them
- **Settings**: Customize pen color and width in plugin settings
- **Tools**: Switch between pen, highlighter, and eraser tools
- **Memory**: Each tool remembers its last used color and width automatically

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
- **PDF Rendering**: pdfjs-dist ✅
- **Drawing Layer**: HTML Canvas API ✅
- **Storage**: In-memory annotations with PDF export ✅
- **Export**: pdf-lib for annotated PDF generation ✅
- **Tools**: Pen, Highlighter, and Eraser ✅
- **Highlighter Effect**: Uses filled rectangles with 30% opacity for high-contrast text highlighting ✅

## Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

## License

MIT License - see LICENSE file for details.

## Support

If you encounter any issues or have feature requests, please create an issue on GitHub.

## Current Status

The plugin is now fully functional for basic PDF annotation needs:

- **PDF Loading**: Supports all standard PDF files with PDF.js
- **Drawing**: Three drawing tools (pen, highlighter, eraser) with full customization
- **Export**: Save annotated PDFs with all your drawings and highlights
- **Performance**: Optimized for smooth drawing experience
- **Cross-platform**: Works on Windows, macOS, and Linux

### What Works Now
- Open any PDF file in Obsidian
- Draw, highlight, and annotate with ease
- Save your annotated PDFs
- Use different colors and line widths
- Erase mistakes with the eraser tool

### Coming Soon
- Undo/redo functionality
- Zoom and pan controls
- Shape tools (rectangles, circles, arrows)
- Text annotations
- Better touch/stylus support
