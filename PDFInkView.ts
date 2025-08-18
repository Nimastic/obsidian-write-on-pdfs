import { ItemView, WorkspaceLeaf, TFile, Notice } from "obsidian";
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument, rgb } from "pdf-lib";

export const VIEW_TYPE_PDFINK = "pdf-ink-view";

type Tool = "pen" | "eraser";

interface Annotation {
  tool: Tool;
  color: string;
  width: number; // canvas px
  points: Array<[number, number]>; // canvas coords
  page: number; // 1-based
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

  private pdfDocument: any = null;
  private totalPages = 0;
  private pageViews: Map<number, PageView> = new Map();

  private annotations: Map<number, Annotation[]> = new Map();
  private isDrawing = false;
  private currentPath: Array<[number, number]> = [];
  private currentTool: Tool = "pen";
  private penColor = "#000000";
  private penWidth = 3;

  private currentFile: TFile | null = null;
  private originalPDFData: ArrayBuffer | null = null;
  private originalPDFFilename = "";

  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
    // Configure PDF.js worker
    this.configurePDFWorker();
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

    const tools = toolbar.createEl("div", { cls: "pdf-tool-selector" });
    this.penBtn = tools.createEl("button", { text: "✏️", cls: "pdf-tool-btn active" });
    this.penBtn.addEventListener("click", () => this.selectTool("pen"));
    this.eraserBtn = tools.createEl("button", { text: "🧽", cls: "pdf-tool-btn" });
    this.eraserBtn.addEventListener("click", () => this.selectTool("eraser"));

    const colorPicker = toolbar.createEl("input", { type: "color" }) as HTMLInputElement;
    colorPicker.value = this.penColor;
    colorPicker.addEventListener("change", () => (this.penColor = colorPicker.value));

    const widthSlider = toolbar.createEl("input", { type: "range" }) as HTMLInputElement;
    widthSlider.min = "1";
    widthSlider.max = "16";
    widthSlider.value = String(this.penWidth);
    widthSlider.addEventListener("input", () => (this.penWidth = parseInt(widthSlider.value)));

    this.pageInfo = toolbar.createEl("span", { text: "No PDF loaded", cls: "pdf-page-info" });

    const clearBtn = toolbar.createEl("button", { text: "Clear", cls: "pdf-clear-btn" });
    clearBtn.addEventListener("click", () => this.clearAnnotations());

    const saveBtn = toolbar.createEl("button", { text: "Save as PDF", cls: "pdf-save-btn" });
    saveBtn.addEventListener("click", () => this.saveAnnotations());

    const refreshBtn = toolbar.createEl("button", { text: "🔄", cls: "pdf-refresh-btn", title: "Refresh PDF data" });
    refreshBtn.addEventListener("click", () => this.refreshPDFData());

    this.pdfContainer = container.createEl("div", { cls: "pdf-ink-container" });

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
  }

  private startDrawing(e: PointerEvent, pageNum: number) {
    if (!this.pdfDocument) return;
    this.isDrawing = true;

    const target = e.currentTarget as HTMLCanvasElement;
    const rect = target.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (this.currentTool === "eraser") {
      this.eraseAtPoint(x, y, pageNum);
      return;
    }

    this.currentPath = [[x, y]];
    const pv = this.pageViews.get(pageNum)!;
    pv.drawingCtx.strokeStyle = this.penColor;
    pv.drawingCtx.lineWidth = this.penWidth;
    pv.drawingCtx.lineCap = "round";
    pv.drawingCtx.lineJoin = "round";
    pv.drawingCtx.beginPath();
    pv.drawingCtx.moveTo(x, y);
  }

  private draw(e: PointerEvent, pageNum: number) {
    if (!this.isDrawing || !this.pdfDocument) return;

    const target = e.currentTarget as HTMLCanvasElement;
    const rect = target.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (this.currentTool === "eraser") {
      this.eraseAtPoint(x, y, pageNum);
      return;
    }

    if (this.currentPath.length > 0) {
      this.currentPath.push([x, y]);
      const pv = this.pageViews.get(pageNum)!;
      pv.drawingCtx.lineTo(x, y);
      pv.drawingCtx.stroke();
    }
  }

  private stopDrawing(_e: PointerEvent, pageNum: number) {
    if (!this.isDrawing || !this.pdfDocument) return;
    this.isDrawing = false;
    if (this.currentPath.length === 0) return;

    if (!this.annotations.has(pageNum)) this.annotations.set(pageNum, []);
    this.annotations.get(pageNum)!.push({
      tool: "pen",
      color: this.penColor,
      width: this.penWidth,
      points: [...this.currentPath],
      page: pageNum,
    });

    this.currentPath = [];
  }

  private selectTool(tool: Tool) {
    this.currentTool = tool;
    this.isDrawing = false;
    this.currentPath = [];
    this.penBtn.classList.toggle("active", tool === "pen");
    this.eraserBtn.classList.toggle("active", tool === "eraser");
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
      if (ann.tool !== "pen" || ann.points.length < 2) continue;
      pv.drawingCtx.strokeStyle = ann.color;
      pv.drawingCtx.lineWidth = ann.width;
      pv.drawingCtx.lineCap = "round";
      pv.drawingCtx.lineJoin = "round";
      pv.drawingCtx.beginPath();
      pv.drawingCtx.moveTo(ann.points[0][0], ann.points[0][1]);
      for (let i = 1; i < ann.points.length; i++) {
        pv.drawingCtx.lineTo(ann.points[i][0], ann.points[i][1]);
      }
      pv.drawingCtx.stroke();
    }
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
          if (ann.tool !== "pen" || ann.points.length < 2) continue;
          const { r, g, b } = this.hexToRgb(ann.color);
          const pts = this.convertCanvasToPDFCoordinates(ann.points, pdfWidth, pdfHeight, pageNum);
          const thickness = ann.width * (pdfWidth / canvasWidth);

          for (let i = 1; i < pts.length; i++) {
            page.drawLine({
              start: pts[i - 1],
              end: pts[i],
              thickness,
              color: rgb(r / 255, g / 255, b / 255),
            });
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

  private async refreshPDFData() {
    try {
      if (!this.currentFile) {
        new Notice("No PDF file to refresh. Please select a PDF file first.");
        return;
      }

      new Notice("Refreshing PDF data...");
      console.log("Refreshing PDF data for file:", this.currentFile.path);
      
      // Reload the PDF data
      const pdfData = await this.app.vault.readBinary(this.currentFile);
      this.originalPDFData = pdfData.slice(0);
      
      // Reload the PDF display
      await this.loadPDFFromArrayBuffer(this.originalPDFData);
      
      new Notice("PDF data refreshed successfully!");
      console.log("PDF data refreshed successfully");
    } catch (error) {
      console.error("Error refreshing PDF data:", error);
      new Notice(`Failed to refresh PDF data: ${error instanceof Error ? error.message : String(error)}`);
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
    this.annotations.clear();
    this.pageViews.forEach((pv) => {
      pv.drawingCtx.clearRect(0, 0, pv.drawingCanvas.width, pv.drawingCanvas.height);
    });
    new Notice("Annotations cleared");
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
}
