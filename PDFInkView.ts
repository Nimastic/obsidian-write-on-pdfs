import { ItemView, Notice, TFile, WorkspaceLeaf } from "obsidian";
import { PDFDocument, rgb } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";

export const VIEW_TYPE_PDFINK = "pdf-ink-view";

type Tool = "pen" | "eraser" | "highlighter";

interface Annotation {
  tool: Tool;
  color: string;
  width: number; // canvas px
  points: Array<[number, number]>; // canvas coords
  page: number; // 1-based
  opacity?: number; // for highlighter
}

type PageView = {
  canvas: HTMLCanvasElement;
  drawingCanvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  drawingCtx: CanvasRenderingContext2D;
  scale: number;
};

export class PDFInkView extends ItemView {
  private pdfContainer!: HTMLDivElement;
  private pageInfo!: HTMLSpanElement;
  private penBtn!: HTMLButtonElement;
  private eraserBtn!: HTMLButtonElement;
  private highlighterBtn!: HTMLButtonElement;
  private colorPicker!: HTMLInputElement;
  private widthSlider!: HTMLInputElement;
  private undoBtn!: HTMLButtonElement;
  private redoBtn!: HTMLButtonElement;

  private pdfDocument: any = null;
  private totalPages = 0;
  private pageViews: Map<number, PageView> = new Map();

  private annotations: Map<number, Annotation[]> = new Map();
  private annotationHistory: Map<number, Annotation[][]> = new Map(); // For undo/redo
  private historyIndex: Map<number, number> = new Map(); // Current position in history
  private isDrawing = false;
  private currentPath: Array<[number, number]> = [];
  private currentTool: Tool = "pen";
  private penColor = "#000000";
  private penWidth = 3;
  
  // Touch gesture handling
  private touchStartDistance = 0;
  private touchStartScale = 1;
  private currentScale = 1;
  private isPinching = false;
  
  // Touch device detection
  private isTouchDevice(): boolean {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }
  
  // Color memory for each tool
  private toolColors: Record<Tool, string> = {
    pen: "#000000",
    highlighter: "#ffff00",
    eraser: "#000000"
  };
  
  // Width memory for each tool
  private toolWidths: Record<Tool, number> = {
    pen: 3,
    highlighter: 6, // Default thicker for highlighter
    eraser: 3
  };

  private currentFile: TFile | null = null;
  private originalPDFData: ArrayBuffer | null = null;
  private originalPDFFilename = "";

  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
    // Configure PDF.js worker
    this.configurePDFWorker();
    // Initialize penColor and penWidth with current tool's values
    this.penColor = this.toolColors[this.currentTool];
    this.penWidth = this.toolWidths[this.currentTool];
  }

  private configurePDFWorker() {
    // Try to set the worker source
    const workerPath = './pdf.worker.min.js';
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerPath;
    
    console.log('Configuring PDF.js worker with path:', workerPath);
    
    // Check if worker file exists
    fetch(workerPath, { method: 'HEAD' })
      .then(response => {
        if (!response.ok) {
          console.warn('PDF.js worker file not found, trying CDN fallback');
          // Fallback to CDN version
          const cdnWorkerPath = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          pdfjsLib.GlobalWorkerOptions.workerSrc = cdnWorkerPath;
          console.log('Using CDN worker path:', cdnWorkerPath);
        } else {
          console.log('PDF.js worker file found and configured');
        }
      })
      .catch(error => {
        console.warn('Could not verify PDF.js worker file, using CDN fallback:', error);
        // Fallback to CDN version
        const cdnWorkerPath = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        pdfjsLib.GlobalWorkerOptions.workerSrc = cdnWorkerPath;
        console.log('Using CDN worker path:', cdnWorkerPath);
      });
      
    // Log final worker configuration
    setTimeout(() => {
      console.log('Final PDF.js worker configuration:', pdfjsLib.GlobalWorkerOptions.workerSrc);
    }, 100);
  }

  getViewType(): string {
    return VIEW_TYPE_PDFINK;
  }

  getDisplayText(): string {
    return this.currentFile ? `PDF Ink: ${this.currentFile.name}` : "PDF Ink View";
  }

  async setState(state: any): Promise<void> {
    if (state?.file) {
      const af = this.app.vault.getAbstractFileByPath(state.file);
      if (af instanceof TFile && af.extension.toLowerCase() === "pdf") {
        this.currentFile = af;
        this.originalPDFFilename = af.name;
        const pdfData = await this.app.vault.readBinary(af);
        // Store a copy to avoid detached buffer issues
        this.originalPDFData = pdfData.slice(0);
        await this.loadPDFFromArrayBuffer(this.originalPDFData);
      }
    }
  }

  getState(): any {
    return this.currentFile ? { file: this.currentFile.path } : {};
  }

  async onOpen() {
    const container = this.contentEl;
    container.empty();

    container.createEl("h3", { text: "PDF Ink View", cls: "pdf-ink-title" });

    const toolbar = container.createEl("div", { cls: "pdf-ink-toolbar" });
    
    // Add touch-friendly class for iPad/tablet devices
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      toolbar.classList.add("pdf-ink-toolbar-touch");
    }

    // File Input Section
    const fileInput = toolbar.createEl("input", { type: "file" }) as HTMLInputElement;
    fileInput.accept = ".pdf";
    fileInput.addEventListener("change", async (e) => {
      const target = e.target as HTMLInputElement;
      if (target.files?.[0]) {
        const f = target.files[0];
        const pdfData = await f.arrayBuffer();
        // Store a copy to avoid detached buffer issues
        this.originalPDFData = pdfData.slice(0);
        this.originalPDFFilename = f.name;
        this.currentFile = null; // not from vault
        await this.loadPDFFromArrayBuffer(this.originalPDFData);
      }
    });

    const fileInputWrapper = toolbar.createEl("div", { cls: "pdf-file-input-wrapper" });
    const fileInputBtn = fileInputWrapper.createEl("button", { 
      text: "📁 Choose PDF", 
      cls: "pdf-file-input-btn" 
    });
    fileInputBtn.addEventListener("click", () => fileInput.click());

    // Tool Selector Section
    const tools = toolbar.createEl("div", { cls: "pdf-tool-selector" });
    this.penBtn = tools.createEl("button", { text: "✏️", cls: "pdf-tool-btn active", title: "Pen Tool" });
    this.penBtn.addEventListener("click", () => this.selectTool("pen"));
    this.eraserBtn = tools.createEl("button", { text: "🧽", cls: "pdf-tool-btn", title: "Eraser Tool" });
    this.eraserBtn.addEventListener("click", () => this.selectTool("eraser"));
    this.highlighterBtn = tools.createEl("button", { text: "🖍️", cls: "pdf-tool-btn", title: "Highlighter Tool" });
    this.highlighterBtn.addEventListener("click", () => this.selectTool("highlighter"));

    // Color Picker Section
    const colorWrapper = toolbar.createEl("div", { cls: "pdf-color-wrapper" });
    colorWrapper.createEl("span", { text: "Color", cls: "pdf-color-label" });
    const colorPicker = colorWrapper.createEl("input", { type: "color" }) as HTMLInputElement;
    this.colorPicker = colorPicker;
    colorPicker.value = this.toolColors[this.currentTool]; // Initialize with current tool's color
    colorPicker.addEventListener("change", () => {
      this.penColor = colorPicker.value;
      this.toolColors[this.currentTool] = this.penColor; // Save to current tool's memory
    });

    // Width Slider Section
    const widthWrapper = toolbar.createEl("div", { cls: "pdf-width-wrapper" });
    widthWrapper.createEl("span", { text: "Width", cls: "pdf-width-label" });
    const widthSlider = widthWrapper.createEl("input", { type: "range" }) as HTMLInputElement;
    this.widthSlider = widthSlider;
    widthSlider.min = "1";
    widthSlider.max = "16";
    widthSlider.value = String(this.toolWidths[this.currentTool]); // Initialize with current tool's width
    widthSlider.addEventListener("input", () => {
      this.penWidth = parseInt(widthSlider.value);
      this.toolWidths[this.currentTool] = this.penWidth; // Save to current tool's memory
    });

    // Page Info
    this.pageInfo = toolbar.createEl("span", { text: "No PDF loaded", cls: "pdf-page-info" });

    // Action Buttons Section
    const actionButtons = toolbar.createEl("div", { cls: "pdf-action-buttons" });

    // Add undo/redo buttons
    this.undoBtn = actionButtons.createEl("button", { text: "↶", cls: "pdf-undo-btn", title: "Undo" });
    this.undoBtn.addEventListener("click", () => this.undo());
    this.undoBtn.disabled = true;

    this.redoBtn = actionButtons.createEl("button", { text: "↷", cls: "pdf-redo-btn", title: "Redo" });
    this.redoBtn.addEventListener("click", () => this.redo());
    this.redoBtn.disabled = true;

    // Add zoom controls
    const zoomResetBtn = actionButtons.createEl("button", { text: "🔍", cls: "pdf-zoom-btn", title: "Reset Zoom" });
    zoomResetBtn.addEventListener("click", () => this.resetZoom());

    const clearBtn = actionButtons.createEl("button", { text: "🗑️", cls: "pdf-clear-btn", title: "Clear All" });
    clearBtn.addEventListener("click", () => this.clearAnnotations());

    const saveBtn = actionButtons.createEl("button", { text: "💾", cls: "pdf-save-btn", title: "Save as PDF" });
    saveBtn.addEventListener("click", () => this.saveAnnotations());

    this.pdfContainer = container.createEl("div", { cls: "pdf-ink-container" });

    // Add iPad-specific class for touch-friendly styling
    if (this.isTouchDevice()) {
      toolbar.classList.add("pdf-ink-toolbar-touch");
    }

    this.showPlaceholder();
  }

  async onClose() {
    this.annotations.clear();
    this.pdfDocument = null;
  }

  /** ---------- PDF loading & rendering ---------- */
  private async loadPDFFromArrayBuffer(arrayBuffer: ArrayBuffer) {
    try {
      console.log("Starting PDF load...");
      console.log("ArrayBuffer size:", arrayBuffer.byteLength);
      console.log("PDF.js worker configured:", pdfjsLib.GlobalWorkerOptions.workerSrc);
      
      // Validate array buffer
      if (!arrayBuffer || arrayBuffer.byteLength === 0) {
        throw new Error("Invalid PDF data: empty or null array buffer");
      }
      
      // Check if it looks like a PDF (starts with %PDF)
      const uint8Array = new Uint8Array(arrayBuffer);
      const header = new TextDecoder().decode(uint8Array.slice(0, 4));
      if (!header.startsWith('%PDF')) {
        throw new Error("Invalid PDF data: file does not appear to be a PDF");
      }
      
      this.pdfDocument = await pdfjsLib.getDocument({ 
        data: arrayBuffer,
        verbosity: 1 // Enable some logging
      }).promise;
      
      this.totalPages = this.pdfDocument.numPages;
      this.pageViews.clear();
      this.annotations.clear();

      console.log("PDF loaded successfully, pages:", this.totalPages);

      this.pdfContainer.empty();
      await this.renderAllPages();

      this.pageInfo.textContent = `Loaded ${this.totalPages} page${this.totalPages > 1 ? "s" : ""}`;
    } catch (e) {
      console.error("PDF loading error:", e);
      
      let errorMessage = "Unknown error occurred";
      if (e instanceof Error) {
        errorMessage = e.message;
        // Handle specific PDF.js errors
        if (e.message.includes('Invalid PDF')) {
          errorMessage = "The file is not a valid PDF";
        } else if (e.message.includes('Password')) {
          errorMessage = "This PDF is password protected";
        } else if (e.message.includes('Worker')) {
          errorMessage = "PDF processing worker failed to load";
        }
      }
      
      new Notice(`Failed to load PDF: ${errorMessage}`);
      
      // Show error details in the UI
      this.pdfContainer.empty();
      const errorDiv = this.pdfContainer.createEl("div", { cls: "pdf-ink-error" });
      errorDiv.innerHTML = `
        <div style="text-align:center;padding:40px;color:#d73a49;">
          <h3>PDF Loading Failed</h3>
          <p>Error: ${errorMessage}</p>
          <p>Please check the console for more details.</p>
          <p>Make sure the file is a valid PDF and not corrupted.</p>
        </div>
      `;
    }
  }

  private async renderAllPages() {
    if (!this.pdfDocument) return;

    const pagesContainer = this.pdfContainer.createEl("div", { cls: "pdf-pages-container" });

    for (let pageNum = 1; pageNum <= this.totalPages; pageNum++) {
      const page = await this.pdfDocument.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.0 });

      const cw = Math.max(480, this.pdfContainer.clientWidth - 40);
      const scale = cw / viewport.width;
      const scaledViewport = page.getViewport({ scale });

      const pageContainer = pagesContainer.createEl("div", { cls: "pdf-page-container" });
      const wrapper = pageContainer.createEl("div", { cls: "pdf-canvas-wrapper" });

      const pdfCanvas = wrapper.createEl("canvas", { cls: "pdf-ink-pdf-canvas" });
      pdfCanvas.width = scaledViewport.width;
      pdfCanvas.height = scaledViewport.height;
      const pdfCtx = pdfCanvas.getContext("2d")!;

      const drawCanvas = wrapper.createEl("canvas", { cls: "pdf-ink-drawing-canvas" });
      drawCanvas.width = scaledViewport.width;
      drawCanvas.height = scaledViewport.height;
      const drawCtx = drawCanvas.getContext("2d")!;
      drawCanvas.style.position = "absolute";
      drawCanvas.style.top = "0";
      drawCanvas.style.left = "0";
      drawCanvas.style.pointerEvents = "auto";
      drawCanvas.style.touchAction = "none";

      await page.render({ canvasContext: pdfCtx, viewport: scaledViewport }).promise;

      this.pageViews.set(pageNum, {
        canvas: pdfCanvas,
        drawingCanvas: drawCanvas,
        ctx: pdfCtx,
        drawingCtx: drawCtx,
        scale,
      });

      this.bindPointerEvents(pageNum, drawCanvas);
    }

    this.addPageLabels(pagesContainer);
    
    // Initialize undo/redo buttons for the first page
    this.updateUndoRedoButtons(1);
    
    // Initialize history for all pages with empty state
    for (let pageNum = 1; pageNum <= this.totalPages; pageNum++) {
      this.initializeHistoryForPage(pageNum);
    }
  }

  private initializeHistoryForPage(pageNum: number) {
    // Initialize history with empty state
    if (!this.annotationHistory.has(pageNum)) {
      this.annotationHistory.set(pageNum, []);
      this.historyIndex.set(pageNum, -1);
    }
    
    const history = this.annotationHistory.get(pageNum)!;
    
    // Add initial empty state if history is empty
    if (history.length === 0) {
      history.push([]); // Empty annotations array
      this.historyIndex.set(pageNum, 0);
    }
    
    this.updateUndoRedoButtons(pageNum);
  }

  private addPageLabels(pagesContainer: HTMLDivElement) {
    const sidebar = pagesContainer.createEl("div", { cls: "pdf-page-sidebar" });
    for (let i = 1; i <= this.totalPages; i++) {
      const label = sidebar.createEl("div", { cls: "pdf-page-label" });
      label.textContent = `Page ${i}`;
      label.addEventListener("click", () => {
        const pageContainer = pagesContainer.children[i - 1] as HTMLElement;
        pageContainer?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  /** ---------- Drawing ---------- */
  private bindPointerEvents(pageNum: number, canvas: HTMLCanvasElement) {
    const start = (e: PointerEvent) => this.startDrawing(e, pageNum);
    const move = (e: PointerEvent) => this.draw(e, pageNum);
    const end = (e: PointerEvent) => this.stopDrawing(e, pageNum);

    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("pointerleave", end);

    // Enhanced touch event handling for iPad support
    canvas.addEventListener("touchstart", (e) => {
      if (e.touches.length === 2) {
        // Two finger touch - start pinch gesture
        this.startPinchGesture(e);
      } else if (e.touches.length === 1) {
        // Single finger touch - allow drawing
        e.preventDefault();
      }
    }, { passive: false });

    canvas.addEventListener("touchmove", (e) => {
      if (e.touches.length === 2) {
        // Two finger touch - handle pinch gesture
        this.handlePinchGesture(e);
        e.preventDefault();
      }
    }, { passive: false });

    canvas.addEventListener("touchend", (e) => {
      if (e.touches.length < 2) {
        // End pinch gesture
        this.endPinchGesture();
      }
    });
    
    // iPad-specific touch optimizations
    if (this.isTouchDevice()) {
      // Prevent zooming and scrolling while drawing
      canvas.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
      canvas.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
      
      // Add touch-specific event handling for better iPad performance
      canvas.addEventListener("touchstart", start);
      canvas.addEventListener("touchmove", move);
      canvas.addEventListener("touchend", end);
    }
  }

  private startPinchGesture(e: TouchEvent) {
    if (e.touches.length === 2) {
      this.isPinching = true;
      this.touchStartDistance = this.getTouchDistance(e.touches[0], e.touches[1]);
      this.touchStartScale = this.currentScale;
      e.preventDefault();
    }
  }

  private handlePinchGesture(e: TouchEvent) {
    if (e.touches.length === 2 && this.isPinching) {
      const currentDistance = this.getTouchDistance(e.touches[0], e.touches[1]);
      const scale = currentDistance / this.touchStartDistance;
      this.currentScale = Math.max(0.5, Math.min(3.0, this.touchStartScale * scale));
      
      // Apply zoom to all pages
      this.pageViews.forEach((pv, pageNum) => {
        this.applyZoomToPage(pageNum, this.currentScale);
      });
      
      e.preventDefault();
    }
  }

  private endPinchGesture() {
    this.isPinching = false;
  }

  private getTouchDistance(touch1: Touch, touch2: Touch): number {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  private applyZoomToPage(pageNum: number, scale: number) {
    const pv = this.pageViews.get(pageNum);
    if (!pv) return;
    
    // Store the scale for coordinate calculations
    pv.scale = scale;
    
    // Apply scale transform to the page container
    const pageContainer = pv.drawingCanvas.parentElement?.parentElement;
    if (pageContainer) {
      pageContainer.style.transform = `scale(${scale})`;
      pageContainer.style.transformOrigin = 'top left';
      
      // Adjust container dimensions to account for scaling
      const originalWidth = pv.canvas.width;
      const originalHeight = pv.canvas.height;
      pageContainer.style.width = `${originalWidth * scale}px`;
      pageContainer.style.height = `${originalHeight * scale}px`;
    }
    
    // Redraw with new scale
    this.redrawPage(pageNum);
  }

  private getScaledCoordinates(x: number, y: number, pageNum: number): [number, number] {
    const pv = this.pageViews.get(pageNum);
    if (!pv) return [x, y];
    
    // Convert screen coordinates to canvas coordinates considering zoom
    const scale = pv.scale || 1;
    return [x / scale, y / scale];
  }

  private startDrawing(e: PointerEvent, pageNum: number) {
    if (!this.pdfDocument || this.isPinching) return;
    
    // Check if this is a multi-touch gesture (zoom/pan)
    if (e.pointerType === "touch" && e.isPrimary === false) {
      return; // Ignore secondary touch points
    }
    
    this.isDrawing = true;

    const target = e.currentTarget as HTMLCanvasElement;
    const rect = target.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Convert to scaled coordinates
    const [scaledX, scaledY] = this.getScaledCoordinates(x, y, pageNum);

    if (this.currentTool === "eraser") {
      this.eraseAtPoint(scaledX, scaledY, pageNum);
      return;
    }

    this.currentPath = [[scaledX, scaledY]];
    const pv = this.pageViews.get(pageNum)!;
    
    // Apply pressure sensitivity for touch devices
    const pressure = e.pressure || 1.0;
    const pressureMultiplier = 0.5 + (pressure * 0.5);
    
    if (this.currentTool === "highlighter") {
      pv.drawingCtx.strokeStyle = this.penColor;
      pv.drawingCtx.lineWidth = (this.penWidth * 2) * pressureMultiplier; // Highlighter with pressure
      pv.drawingCtx.globalAlpha = 0.3; // Much higher contrast
      pv.drawingCtx.globalCompositeOperation = 'source-over';
    } else {
      pv.drawingCtx.strokeStyle = this.penColor;
      pv.drawingCtx.lineWidth = this.penWidth * pressureMultiplier; // Pen with pressure
      pv.drawingCtx.globalAlpha = 1.0; // Fully opaque
      pv.drawingCtx.globalCompositeOperation = 'source-over';
    }
    
    pv.drawingCtx.lineCap = "round";
    pv.drawingCtx.lineJoin = "round";
    pv.drawingCtx.beginPath();
    pv.drawingCtx.moveTo(scaledX, scaledY);
    
    // Reset blend mode after setup to avoid affecting other operations
    if (this.currentTool === "highlighter") {
      pv.drawingCtx.globalCompositeOperation = 'source-over';
    }
  }

  private draw(e: PointerEvent, pageNum: number) {
    if (!this.isDrawing || !this.pdfDocument || this.isPinching) return;
    
    // Check if this is a multi-touch gesture (zoom/pan)
    if (e.pointerType === "touch" && e.isPrimary === false) {
      return; // Ignore secondary touch points
    }

    const target = e.currentTarget as HTMLCanvasElement;
    const rect = target.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Convert to scaled coordinates
    const [scaledX, scaledY] = this.getScaledCoordinates(x, y, pageNum);

    if (this.currentTool === "eraser") {
      this.eraseAtPoint(scaledX, scaledY, pageNum);
      return;
    }

    if (this.currentPath.length > 0) {
      const lastPoint = this.currentPath[this.currentPath.length - 1];
      const [lastX, lastY] = lastPoint;
      
      // Calculate distance between points
      const distance = Math.sqrt((scaledX - lastX) ** 2 + (scaledY - lastY) ** 2);
      
      // If points are too far apart, interpolate between them for smoother lines
      if (distance > 2) {
        const steps = Math.ceil(distance / 1.5); // Interpolate every 1.5 pixels
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const interpX = lastX + (scaledX - lastX) * t;
          const interpY = lastY + (scaledY - lastY) * t;
          this.currentPath.push([interpX, interpY]);
        }
      } else {
        this.currentPath.push([scaledX, scaledY]);
      }
      
      const pv = this.pageViews.get(pageNum)!;
      
      // Apply pressure sensitivity for touch devices
      const pressure = e.pressure || 1.0;
      const pressureMultiplier = 0.5 + (pressure * 0.5);
      
      if (this.currentTool === "highlighter") {
        // For highlighter, draw filled rectangles with better overlap
        this.drawSmoothHighlighter(pv, this.currentPath, pressureMultiplier);
      } else {
        // For pen, draw smooth connected lines
        this.drawSmoothPen(pv, this.currentPath, pressureMultiplier);
      }
    }
  }

  private drawSmoothHighlighter(pv: PageView, path: Array<[number, number]>, pressureMultiplier: number) {
    if (path.length < 2) return;
    
    const width = this.penWidth * 2 * pressureMultiplier;
    
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i];
      const [prevX, prevY] = path[i - 1];
      
      // Draw a filled rectangle between the two points with better overlap
      const dx = x - prevX;
      const dy = y - prevY;
      const length = Math.sqrt(dx * dx + dy * dy);
      
      if (length > 0) {
        pv.drawingCtx.save();
        pv.drawingCtx.translate(prevX, prevY);
        pv.drawingCtx.rotate(Math.atan2(dy, dx));
        
        // Use slightly wider rectangles with better overlap to eliminate gaps
        pv.drawingCtx.fillRect(0, -width/2 - 1, length + 2, width + 2);
        pv.drawingCtx.restore();
      }
    }
  }

  private drawSmoothPen(pv: PageView, path: Array<[number, number]>, pressureMultiplier: number) {
    if (path.length < 2) return;
    
    pv.drawingCtx.beginPath();
    pv.drawingCtx.moveTo(path[0][0], path[0][1]);
    
    // Use quadratic curves for smoother lines
    for (let i = 1; i < path.length - 1; i++) {
      const [x, y] = path[i];
      const [nextX, nextY] = path[i + 1];
      
      // Calculate control point for smooth curve
      const cpx = (x + nextX) / 2;
      const cpy = (y + nextY) / 2;
      
      pv.drawingCtx.quadraticCurveTo(x, y, cpx, cpy);
    }
    
    // Connect to the last point
    if (path.length > 1) {
      const [lastX, lastY] = path[path.length - 1];
      pv.drawingCtx.lineTo(lastX, lastY);
    }
    
    pv.drawingCtx.stroke();
  }

  private stopDrawing(_e: PointerEvent, pageNum: number) {
    if (!this.isDrawing || !this.pdfDocument) return;
    this.isDrawing = false;
    if (this.currentPath.length === 0) return;

    if (!this.annotations.has(pageNum)) this.annotations.set(pageNum, []);
    
    const annotation: Annotation = {
      tool: this.currentTool,
      color: this.penColor,
      width: this.currentTool === "highlighter" ? this.penWidth * 2 : this.penWidth,
      points: [...this.currentPath],
      page: pageNum,
    };
    
    // Add opacity for highlighter
    if (this.currentTool === "highlighter") {
      annotation.opacity = 0.3;
    }
    
    this.annotations.get(pageNum)!.push(annotation);
    
    // Save to history for undo/redo
    this.saveToHistory(pageNum);

    this.currentPath = [];
  }

  /** ---------- Undo/Redo System ---------- */
  private saveToHistory(pageNum: number) {
    if (!this.annotationHistory.has(pageNum)) {
      this.annotationHistory.set(pageNum, []);
      this.historyIndex.set(pageNum, -1);
    }
    
    const history = this.annotationHistory.get(pageNum)!;
    const currentIndex = this.historyIndex.get(pageNum)!;
    
    // Remove any future history if we're not at the end
    if (currentIndex < history.length - 1) {
      history.splice(currentIndex + 1);
    }
    
    // Add current state to history
    const currentAnnotations = this.annotations.get(pageNum) || [];
    history.push([...currentAnnotations]);
    
    // Limit history size to prevent memory issues
    if (history.length > 50) {
      history.shift();
    }
    
    // Update index to point to the new state
    this.historyIndex.set(pageNum, history.length - 1);
    
    this.updateUndoRedoButtons(pageNum);
  }

  private undo() {
    const pageNum = this.getCurrentPageNumber();
    if (pageNum === null) return;
    
    const history = this.annotationHistory.get(pageNum);
    const currentIndex = this.historyIndex.get(pageNum);
    
    if (!history || currentIndex === undefined || currentIndex <= 0) return;
    
    const newIndex = currentIndex - 1;
    this.historyIndex.set(pageNum, newIndex);
    
    // Restore previous state
    const previousAnnotations = history[newIndex];
    this.annotations.set(pageNum, [...previousAnnotations]);
    
    // Redraw the page
    this.redrawPage(pageNum);
    this.updateUndoRedoButtons(pageNum);
  }

  private redo() {
    const pageNum = this.getCurrentPageNumber();
    if (pageNum === null) return;
    
    const history = this.annotationHistory.get(pageNum);
    const currentIndex = this.historyIndex.get(pageNum);
    
    if (!history || currentIndex === undefined || currentIndex >= history.length - 1) return;
    
    const newIndex = currentIndex + 1;
    this.historyIndex.set(pageNum, newIndex);
    
    // Restore next state
    const nextAnnotations = history[newIndex];
    this.annotations.set(pageNum, [...nextAnnotations]);
    
    // Redraw the page
    this.redrawPage(pageNum);
    this.updateUndoRedoButtons(pageNum);
  }

  private getCurrentPageNumber(): number | null {
    // Get the currently visible page number
    for (const [pageNum, pv] of this.pageViews) {
      const rect = pv.drawingCanvas.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        return pageNum;
      }
    }
    return 1; // Default to first page if none visible
  }

  private updateUndoRedoButtons(pageNum: number) {
    const history = this.annotationHistory.get(pageNum);
    const currentIndex = this.historyIndex.get(pageNum);
    
    if (this.undoBtn) {
      this.undoBtn.disabled = !history || currentIndex === undefined || currentIndex <= 0;
    }
    
    if (this.redoBtn) {
      this.redoBtn.disabled = !history || currentIndex === undefined || currentIndex >= (history?.length || 0) - 1;
    }
  }

  private redrawPage(pageNum: number) {
    const pv = this.pageViews.get(pageNum);
    if (!pv) return;
    
    // Clear the drawing canvas
    pv.drawingCtx.clearRect(0, 0, pv.drawingCanvas.width, pv.drawingCanvas.height);
    
    // Redraw all annotations for this page
    const pageAnnotations = this.annotations.get(pageNum) || [];
    for (const annotation of pageAnnotations) {
      this.drawAnnotation(annotation, pv);
    }
  }

  private drawAnnotation(annotation: Annotation, pv: PageView) {
    if (annotation.points.length < 2) return;
    
    pv.drawingCtx.strokeStyle = annotation.color;
    pv.drawingCtx.lineWidth = annotation.width;
    pv.drawingCtx.globalAlpha = annotation.opacity || 1.0;
    pv.drawingCtx.lineCap = "round";
    pv.drawingCtx.lineJoin = "round";
    
    pv.drawingCtx.beginPath();
    pv.drawingCtx.moveTo(annotation.points[0][0], annotation.points[0][1]);
    
    if (annotation.tool === "highlighter") {
      // Draw highlighter as filled rectangles
      for (let i = 1; i < annotation.points.length; i++) {
        const [x, y] = annotation.points[i];
        const [prevX, prevY] = annotation.points[i - 1];
        const width = annotation.width;
        
        const dx = x - prevX;
        const dy = y - prevY;
        const length = Math.sqrt(dx * dx + dy * dy);
        
        if (length > 0) {
          pv.drawingCtx.save();
          pv.drawingCtx.translate(prevX, prevY);
          pv.drawingCtx.rotate(Math.atan2(dy, dx));
          pv.drawingCtx.fillRect(0, -width/2, length, width);
          pv.drawingCtx.restore();
        }
      }
    } else {
      // Draw normal pen lines
      for (let i = 1; i < annotation.points.length; i++) {
        const [x, y] = annotation.points[i];
        pv.drawingCtx.lineTo(x, y);
      }
      pv.drawingCtx.stroke();
    }
    
    pv.drawingCtx.globalAlpha = 1.0;
  }

  private selectTool(tool: Tool) {
    // Save current color and width for current tool
    this.toolColors[this.currentTool] = this.penColor;
    this.toolWidths[this.currentTool] = this.penWidth;
    
    // Switch to new tool
    this.currentTool = tool;
    
    // Restore color and width for the new tool
    this.penColor = this.toolColors[tool];
    this.penWidth = this.toolWidths[tool];
    
    // Update color picker to show the tool's color
    if (this.colorPicker) {
      this.colorPicker.value = this.penColor;
    }
    
    // Update width slider to show the tool's width
    if (this.widthSlider) {
      this.widthSlider.value = String(this.penWidth);
    }
    
    this.isDrawing = false;
    this.currentPath = [];
    this.penBtn.classList.toggle("active", tool === "pen");
    this.eraserBtn.classList.toggle("active", tool === "eraser");
    this.highlighterBtn.classList.toggle("active", tool === "highlighter");
    this.pageViews.forEach((pv) => (pv.drawingCanvas.style.cursor = "crosshair"));
  }

  private eraseAtPoint(x: number, y: number, pageNum: number) {
    const anns = this.annotations.get(pageNum) || [];
    const toRemove: number[] = [];
    const threshold = 8;

    for (let i = 0; i < anns.length; i++) {
      const ann = anns[i];
      for (let j = 1; j < ann.points.length; j++) {
        const [x1, y1] = ann.points[j - 1];
        const [x2, y2] = ann.points[j];
        const d = this.distanceToSegment(x, y, x1, y1, x2, y2);
        if (d <= Math.max(threshold, ann.width)) {
          toRemove.push(i);
          break;
        }
      }
    }
    toRemove.reverse().forEach((idx) => anns.splice(idx, 1));
    this.annotations.set(pageNum, anns);
    this.redrawAnnotationsForPage(pageNum);
  }

  private distanceToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
    const A = px - x1, B = py - y1, C = x2 - x1, D = y2 - y1;
    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    if (lenSq === 0) return Math.hypot(A, B);
    let t = dot / lenSq;
    t = Math.max(0, Math.min(1, t));
    const x = x1 + t * C, y = y1 + t * D;
    return Math.hypot(px - x, py - y);
  }

  private redrawAnnotationsForPage(pageNum: number) {
    const pv = this.pageViews.get(pageNum);
    if (!pv) return;
    pv.drawingCtx.clearRect(0, 0, pv.drawingCanvas.width, pv.drawingCanvas.height);
    const anns = this.annotations.get(pageNum) || [];

    for (const ann of anns) {
      if (ann.tool !== "pen" && ann.tool !== "highlighter" || ann.points.length < 2) continue;
      
      if (ann.tool === "highlighter") {
        // Render highlighter as filled rectangles
        pv.drawingCtx.fillStyle = ann.color;
        pv.drawingCtx.globalAlpha = ann.opacity || 0.3;
        
        for (let i = 1; i < ann.points.length; i++) {
          const [prevX, prevY] = ann.points[i - 1];
          const [currX, currY] = ann.points[i];
          const width = ann.width;
          
          // Calculate rectangle dimensions
          const dx = currX - prevX;
          const dy = currY - prevY;
          const length = Math.sqrt(dx * dx + dy * dy);
          
          if (length > 0) {
            // Draw a filled rectangle along the path
            pv.drawingCtx.save();
            pv.drawingCtx.translate(prevX, prevY);
            pv.drawingCtx.rotate(Math.atan2(dy, dx));
            pv.drawingCtx.fillRect(0, -width/2, length, width);
            pv.drawingCtx.restore();
          }
        }
      } else {
        // Render pen as normal strokes
        pv.drawingCtx.strokeStyle = ann.color;
        pv.drawingCtx.lineWidth = ann.width;
        pv.drawingCtx.lineCap = "round";
        pv.drawingCtx.lineJoin = "round";
        pv.drawingCtx.globalAlpha = 1.0;
        
        pv.drawingCtx.beginPath();
        pv.drawingCtx.moveTo(ann.points[0][0], ann.points[0][1]);
        for (let i = 1; i < ann.points.length; i++) {
          pv.drawingCtx.lineTo(ann.points[i][0], ann.points[i][1]);
        }
        pv.drawingCtx.stroke();
      }
    }
    
    // Reset global alpha
    pv.drawingCtx.globalAlpha = 1.0;
    // Reset blend mode
    pv.drawingCtx.globalCompositeOperation = 'source-over';
  }

  /** ---------- Export ---------- */
  private async saveAnnotations() {
    if (!this.pdfDocument || this.annotations.size === 0) {
      new Notice("Nothing to save.");
      return;
    }
    const base =
      this.currentFile?.name?.toLowerCase().endsWith(".pdf")
        ? this.stripExt(this.currentFile!.name)
        : this.stripExt(this.originalPDFFilename || "document");

    await this.exportAnnotatedPDF(base);
  }

  private async exportAnnotatedPDF(baseName: string) {
    try {
      console.log("Starting PDF export...");
      
      const originalPdfBytes = await this.getOriginalPDFBytes();
      if (!originalPdfBytes) {
        new Notice("No original PDF data found. Please reload the PDF and try again.");
        return;
      }
      
      console.log("Original PDF data size:", originalPdfBytes.length);
      console.log("Original PDF data type:", originalPdfBytes.constructor.name);
      
      // Validate the PDF data
      if (originalPdfBytes.length === 0) {
        new Notice("PDF data is empty. Please reload the PDF and try again.");
        return;
      }
      
      // Check if it's a valid PDF header
      const header = String.fromCharCode(...originalPdfBytes.slice(0, 4));
      if (!header.startsWith('%PDF')) {
        new Notice("Invalid PDF data. Please reload the PDF and try again.");
        return;
      }
      
      console.log("Loading PDF document...");
      const pdfDoc = await PDFDocument.load(originalPdfBytes);
      const pageCount = pdfDoc.getPageCount();
      console.log("PDF loaded with", pageCount, "pages");

      for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
        const page = pdfDoc.getPage(pageNum - 1);
        const { width: pdfWidth, height: pdfHeight } = page.getSize();

        const anns = this.annotations.get(pageNum) ?? [];
        if (anns.length === 0) continue;

        const pv = this.pageViews.get(pageNum);
        if (!pv) continue;

        const canvasWidth = pv.drawingCanvas.width;

        for (const ann of anns) {
          if (ann.tool !== "pen" && ann.tool !== "highlighter" || ann.points.length < 2) continue;
          
          const { r, g, b } = this.hexToRgb(ann.color);
          const pts = this.convertCanvasToPDFCoordinates(ann.points, pdfWidth, pdfHeight, pageNum);
          const thickness = ann.width * (pdfWidth / canvasWidth);
          
          // Use source color; apply opacity for highlighter during stroke
          const color = rgb(r / 255, g / 255, b / 255);

          for (let i = 1; i < pts.length; i++) {
            if (ann.tool === "highlighter") {
              page.drawLine({
                start: pts[i - 1],
                end: pts[i],
                thickness,
                color,
                opacity: ann.opacity ?? 0.3,
              });
            } else {
              page.drawLine({
                start: pts[i - 1],
                end: pts[i],
                thickness,
                color,
              });
            }
          }
        }
      }

      console.log("Saving PDF document...");
      const pdfBytes = await pdfDoc.save();
      console.log("PDF saved, size:", pdfBytes.length);
      
      const outPath = this.currentFile
        ? `${this.currentFile.parent?.path ?? ""}/${this.stripExt(this.currentFile.name)}_annotated.pdf`
        : `PDF Ink Exports/${baseName}_annotated.pdf`;

      await this.ensureFolderExists(outPath.substring(0, outPath.lastIndexOf("/")));

      const vaultAny = this.app.vault as any;
      if (typeof vaultAny.createBinary === "function") {
        const existing = this.app.vault.getAbstractFileByPath(outPath);
        if (existing) await vaultAny.modifyBinary(existing, pdfBytes);
        else await vaultAny.createBinary(outPath, pdfBytes);
      } else {
        await this.app.vault.adapter.writeBinary(outPath, pdfBytes.buffer);
      }

      new Notice(`Saved: ${outPath}`);
      console.log("PDF export completed successfully");
    } catch (err: any) {
      console.error("Error exporting PDF:", err);
      
      let errorMessage = "Unknown error occurred";
      if (err instanceof Error) {
        errorMessage = err.message;
        
        // Handle specific error types
        if (err.message.includes('detached array buffer')) {
          errorMessage = "PDF data corrupted. Please reload the PDF and try again.";
        } else if (err.message.includes('Invalid PDF')) {
          errorMessage = "Invalid PDF format. Please check the file and try again.";
        } else if (err.message.includes('Cannot read')) {
          errorMessage = "Cannot read PDF data. Please reload the PDF and try again.";
        }
      }
      
      new Notice(`Failed to export PDF: ${errorMessage}`);
    }
  }

  private async getOriginalPDFBytes(): Promise<Uint8Array | null> {
    try {
      // Always try to get fresh data from the file first
      if (this.currentFile) {
        const ab = await this.app.vault.readBinary(this.currentFile);
        return new Uint8Array(ab);
      }
      
      // Fallback to stored data if no file
      if (this.originalPDFData) {
        try {
          // Create a copy to avoid detached buffer issues
          return new Uint8Array(this.originalPDFData.slice(0));
        } catch (error) {
          console.warn('Stored PDF data is corrupted, attempting to refresh...');
          // Try to refresh the data if possible
          if (this.currentFile) {
            const ab = await this.app.vault.readBinary(this.currentFile);
            this.originalPDFData = ab.slice(0); // Refresh stored data
            return new Uint8Array(ab);
          }
          // As a last resort, try to get data from the loaded PDF document
          if (this.pdfDocument && typeof this.pdfDocument.getData === 'function') {
            try {
              const data: any = await this.pdfDocument.getData();
              const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
              // Cache a copy for later
              this.originalPDFData = bytes.buffer.slice(0);
              return bytes;
            } catch (e) {
              console.warn('Failed to retrieve PDF data from loaded document:', e);
            }
          }
          return null;
        }
      }
      
      // If we have a loaded pdfDocument, attempt to retrieve its bytes
      if (this.pdfDocument && typeof this.pdfDocument.getData === 'function') {
        try {
          const data: any = await this.pdfDocument.getData();
          const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
          // Cache a copy for later
          this.originalPDFData = bytes.buffer.slice(0);
          return bytes;
        } catch (e) {
          console.warn('Failed to retrieve PDF data from loaded document:', e);
        }
      }
      
      return null;
    } catch (error) {
      console.error('Error getting original PDF bytes:', error);
      return null;
    }
  }

  

  /** ---------- Utils ---------- */
  private stripExt(name: string) {
    const i = name.toLowerCase().lastIndexOf(".pdf");
    return i >= 0 ? name.substring(0, i) : name;
  }

  private async ensureFolderExists(folderPath: string) {
    if (!folderPath) return;
    const adapter = this.app.vault.adapter;
    if (!(await adapter.exists(folderPath))) {
      const parts = folderPath.split("/").filter(Boolean);
      let cur = "";
      for (const p of parts) {
        cur = cur ? `${cur}/${p}` : p;
        if (!(await adapter.exists(cur))) {
          await this.app.vault.createFolder(cur);
        }
      }
    }
  }

  private convertCanvasToPDFCoordinates(
    canvasPoints: Array<[number, number]>,
    pdfWidth: number,
    pdfHeight: number,
    pageNum: number
  ): Array<{ x: number; y: number }> {
    const pv = this.pageViews.get(pageNum);
    if (!pv) return [];
    const cw = pv.drawingCanvas.width;
    const ch = pv.drawingCanvas.height;

    return canvasPoints.map(([cx, cy]) => {
      const x = (cx / cw) * pdfWidth;
      const y = pdfHeight - (cy / ch) * pdfHeight; // flip Y
      return { x, y };
    });
  }

  private hexToRgb(hex: string): { r: number; g: number; b: number } {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return m
      ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) }
      : { r: 0, g: 0, b: 0 };
  }

  private clearAnnotations() {
    if (!this.pdfDocument) return;
    
    // Save current state to history before clearing
    for (let pageNum = 1; pageNum <= this.totalPages; pageNum++) {
      if (this.annotations.has(pageNum) && this.annotations.get(pageNum)!.length > 0) {
        this.saveToHistory(pageNum);
        this.annotations.set(pageNum, []);
        this.redrawPage(pageNum);
      }
    }
    
    new Notice("All annotations cleared");
  }

  private showPlaceholder() {
    const placeholder = this.pdfContainer.createEl("div", { cls: "pdf-ink-loading" });
    placeholder.innerHTML = `
      <div style="text-align:center;padding:40px;">
        <h3 style="color:#666;margin-bottom:12px;">PDF Ink View</h3>
        <p style="color:#999;">Open a PDF (command) or pick a PDF with the toolbar input.</p>
      </div>
    `;
  }

  private resetZoom() {
    this.currentScale = 1;
    
    // Reset zoom for all pages
    this.pageViews.forEach((pv, pageNum) => {
      this.applyZoomToPage(pageNum, 1);
    });
    
    new Notice("Zoom reset to 100%");
  }
}