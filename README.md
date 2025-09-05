# Obsidian PDF Ink Plugin

Enable users to open a PDF inside Obsidian and draw/write directly on top of it with freehand pen, shapes, and text. **Now with full iPad support, Apple Pencil pressure sensitivity, and a modern GoodNotes-style interface!**

This plugin provides a custom view that allows you to:
- Open PDF files in a dedicated drawing interface
- Draw freehand with adjustable pen colors and widths
- Annotate PDFs directly within your Obsidian vault
- Save annotations alongside your PDF files
- **NEW**: Full iPad and Apple Pencil support with pressure sensitivity
- **NEW**: Pinch-to-zoom functionality like GoodNotes/Notability
- **NEW**: Undo/redo system for all annotations
- **NEW**: Modern, touch-friendly interface

## ✨ Features

### 🎯 **Core Functionality**
- ✅ Custom PDF Ink view type with modern interface
- ✅ Advanced drawing canvas with mouse and touch support
- ✅ Pen tool with configurable color, width, and pressure sensitivity
- ✅ Highlighter tool with semi-transparent drawing and smooth fills
- ✅ Eraser tool for removing annotations
- ✅ Settings panel for customization
- ✅ Commands to open PDF Ink view in center or right panel
- ✅ Ribbon icon for quick access
- ✅ PDF rendering with PDF.js
- ✅ Annotation persistence and export to PDF

### 🖊️ **Drawing Tools**

#### ✏️ **Pen Tool**
- Draw solid lines in any color with smooth curves
- Adjustable line width (1-16 pixels)
- **NEW**: Apple Pencil pressure sensitivity on iPad
- **NEW**: Smooth line interpolation for continuous strokes
- Perfect for precise annotations and signatures

#### 🖍️ **Highlighter Tool**
- Semi-transparent highlighting for text emphasis
- **NEW**: Filled highlighting that covers text areas completely
- **NEW**: Smooth overlapping rectangles for seamless coverage
- **NEW**: Pressure sensitivity for natural highlighting
- High-contrast highlighting with 30% opacity for maximum readability
- Remembers your preferred color and width for each tool separately

#### 🧽 **Eraser Tool**
- Click on any annotation to remove it
- Intelligent detection of nearby lines
- Works with both pen and highlighter annotations
- **NEW**: Touch-optimized for iPad

### 🚀 **Advanced Features**

#### 📱 **iPad & Touch Support**
- **Apple Pencil**: Full pressure sensitivity support
- **Touch Optimization**: Larger buttons and controls for finger navigation
- **Gesture Prevention**: Prevents zooming/scrolling while drawing
- **Performance**: Optimized touch event handling for smooth iPad experience
- **Responsive Design**: Automatically adapts to mobile vs desktop interfaces

#### 🔍 **Zoom & Navigation**
- **Pinch-to-Zoom**: Natural zoom gestures like GoodNotes/Notability
- **Zoom Range**: 50% to 300% (0.5x to 3.0x scale)
- **Zoom Reset**: Quick return to 100% zoom
- **Coordinate Scaling**: Drawing coordinates properly scaled at all zoom levels

#### ↩️ **Undo/Redo System**
- **Complete History**: Tracks all annotation changes per page
- **Smart Management**: Each page maintains its own undo/redo history
- **Visual Feedback**: Buttons automatically enabled/disabled based on available history
- **Memory Efficient**: Limited to 50 states per page to prevent memory issues

#### 🎨 **Modern Interface**
- **GoodNotes Style**: Clean, professional interface similar to dedicated note-taking apps
- **Touch-Friendly**: Optimized for both desktop and iPad use
- **Responsive Layout**: Automatically adapts to different screen sizes
- **Dark Mode**: Full dark mode support with automatic detection

### 🔧 **Technical Features**
- **Cross-Platform**: Works seamlessly on Windows, macOS, Linux, and iPad
- **Performance**: Optimized for smooth drawing experience
- **Memory Management**: Efficient annotation storage and rendering
- **Export Quality**: High-quality PDF export with all annotations preserved

## 📱 **iPad Features**

### **Apple Pencil Support**
- **Pressure Sensitivity**: Natural line thickness based on pressure
- **Tilt Support**: Responsive to pencil angle
- **Low Latency**: Optimized for smooth drawing experience

### **Touch Optimization**
- **Larger Controls**: 56x56px touch targets for easy finger navigation
- **Gesture Recognition**: Distinguishes between drawing and zoom gestures
- **Touch Prevention**: Blocks unwanted interactions while drawing
- **Performance**: Optimized touch event handling

### **Interface Adaptation**
- **Automatic Detection**: Recognizes iPad and applies touch-friendly styling
- **Responsive Layout**: Adapts toolbar spacing and button sizes
- **Touch Feedback**: Visual feedback for all touch interactions

## 🚀 **Installation**

### **From Obsidian Community Plugins**
1. Open Obsidian Settings
2. Go to Community Plugins
3. Search for "PDF Ink Plugin"
4. Install and enable the plugin

### **Manual Installation**
1. Download the latest release
2. Extract the files to your vault's `.obsidian/plugins/pdf-ink-plugin/` folder
3. Enable the plugin in Obsidian Settings

## 📖 **Usage**

### **Opening PDF Ink View**

#### **Desktop (Windows/Mac/Linux)**
- **Ribbon Icon**: Click the pen icon in the left ribbon
- **Center View**: Ctrl/Cmd+click ribbon icon for center panel
- **Right Panel**: Regular click for right panel
- **Command Palette**: Use "Open PDF Ink view (center)" or "Open PDF Ink view (right)"

#### **iPad**
- **Automatic**: Always opens in center view for full-screen experience
- **Ribbon Icon**: Tap the pen icon in the left ribbon
- **Command Palette**: Use any "Open PDF Ink" command

### **Drawing & Annotation**

#### **Mouse/Trackpad**
- **Click and Drag**: Draw with smooth, continuous lines
- **Pressure Simulation**: Automatic line thickness variation
- **Tool Switching**: Click tool buttons to switch between pen, highlighter, and eraser

#### **iPad/Apple Pencil**
- **Natural Drawing**: Pressure sensitivity for realistic pen strokes
- **Touch Gestures**: Pinch-to-zoom, single-finger drawing
- **Tool Memory**: Each tool remembers your preferred settings

#### **Tools & Settings**
- **Color Picker**: Choose any color for your annotations
- **Width Slider**: Adjust line thickness from 1-16 pixels
- **Tool Memory**: Each tool remembers its last used color and width
- **Quick Access**: Toolbar provides instant access to all features

### **Advanced Features**

#### **Zoom & Navigation**
- **Pinch-to-Zoom**: Use two fingers to zoom in/out naturally
- **Zoom Reset**: Tap the 🔍 button to return to 100% zoom
- **Drawing at Zoom**: All drawing coordinates properly scaled

#### **Undo/Redo**
- **Undo**: Tap ↶ button to undo last action
- **Redo**: Tap ↷ button to redo undone action
- **Per-Page**: History maintained separately for each page
- **Visual Feedback**: Buttons show available actions

#### **File Management**
- **Choose PDF**: Tap 📁 button to select any PDF file
- **Save Annotations**: Tap 💾 button to export annotated PDF
- **Clear All**: Tap 🗑️ button to remove all annotations (undoable)

## ⚙️ **Settings**

### **Default Preferences**
- **Default Pen Color**: Choose your preferred drawing color
- **Default Pen Width**: Set the default line thickness
- **Default Tool**: Select which tool to start with

### **Tool Memory**
- **Automatic**: Each tool remembers your last used settings
- **Persistent**: Settings saved between sessions
- **Per-Tool**: Separate memory for pen, highlighter, and eraser

## 🛠️ **Development**

This project uses TypeScript and follows the Obsidian plugin development guidelines.

### **Prerequisites**
- Node.js 16+
- npm or yarn

### **Setup**
1. Clone this repository
2. Run `npm install` to install dependencies
3. Run `npm run dev` to start development mode
4. Make changes to `main.ts` and `PDFInkView.ts`
5. Reload Obsidian to test changes

### **Building**
- `npm run dev` - Development mode with watch
- `npm run build` - Production build

## 🔧 **Technical Details**

- **Base**: Obsidian plugin template (TypeScript, esbuild)
- **PDF Rendering**: pdfjs-dist ✅
- **Drawing Layer**: HTML Canvas API with pressure sensitivity ✅
- **Storage**: In-memory annotations with PDF export ✅
- **Export**: pdf-lib for annotated PDF generation ✅
- **Tools**: Pen, Highlighter, and Eraser with pressure support ✅
- **Touch Support**: Full iPad and Apple Pencil optimization ✅
- **Zoom System**: Pinch-to-zoom with coordinate scaling ✅
- **Undo/Redo**: Complete history management system ✅
- **Interface**: Modern GoodNotes-style design ✅

## 🌟 **What's New in This Version**

### **Major Features**
- ✨ **Apple Pencil Support**: Full pressure sensitivity on iPad
- 🔍 **Pinch-to-Zoom**: Natural zoom gestures like GoodNotes
- ↩️ **Undo/Redo**: Complete annotation history system
- 📱 **iPad Optimization**: Touch-friendly interface and controls
- 🎨 **Modern Design**: GoodNotes-style professional interface

### **Improvements**
- 🚀 **Performance**: Optimized touch event handling
- 🎯 **Accuracy**: Smooth line interpolation and pressure curves
- 📐 **Scaling**: Proper coordinate scaling at all zoom levels
- 🎨 **Styling**: Professional, modern visual design
- 🔧 **Reliability**: Better error handling and state management

## 📊 **Current Status**

The plugin is now **fully production-ready** with professional-grade features:

### **✅ What Works Now**
- **PDF Loading**: Supports all standard PDF files with PDF.js
- **Drawing**: Three drawing tools with pressure sensitivity and smooth curves
- **Touch Support**: Full iPad optimization with Apple Pencil support
- **Zoom**: Pinch-to-zoom with proper coordinate scaling
- **Undo/Redo**: Complete history management for all annotations
- **Export**: High-quality PDF export with all annotations preserved
- **Performance**: Optimized for smooth drawing experience
- **Cross-Platform**: Works seamlessly on Windows, macOS, Linux, and iPad
- **Interface**: Modern, professional design similar to GoodNotes/Notability

### **🚀 Ready for Production**
- **Professional Quality**: Rivals dedicated note-taking apps
- **iPad First**: Optimized for Apple Pencil and touch
- **Performance**: Smooth, responsive drawing experience
- **Reliability**: Robust error handling and state management
- **User Experience**: Intuitive, modern interface design

## 🤝 **Contributing**

Contributions are welcome! Please feel free to submit issues and pull requests.

### **Areas for Contribution**
- **Testing**: iPad and Apple Pencil testing
- **Documentation**: User guides and tutorials
- **Localization**: Multi-language support
- **Features**: Additional drawing tools and enhancements

## 📄 **License**

MIT License - see LICENSE file for details.

## 🆘 **Support**

If you encounter any issues or have feature requests, please create an issue on GitHub.

### **Common Issues**
- **iPad Zoom**: Use pinch-to-zoom with two fingers
- **Pressure Sensitivity**: Ensure Apple Pencil is connected and charged
- **Touch Drawing**: Single-finger drawing, two-finger zooming
- **Performance**: Close other apps for optimal iPad performance

## 🎉 **Success Story**

This plugin now provides a **professional-grade PDF annotation experience** that rivals dedicated note-taking apps like GoodNotes and Notability, while maintaining full integration with your Obsidian knowledge base. Whether you're on desktop or iPad, you can now annotate PDFs with the same quality and ease as the best note-taking apps in the world!
