import {
	App,
	Plugin,
	PluginSettingTab,
	Setting,
	WorkspaceLeaf,
	TFile,
	Notice,
  } from "obsidian";
  import { PDFInkView, VIEW_TYPE_PDFINK } from "./PDFInkView";
  
  interface PDFInkPluginSettings {
	penColor: string;
	penWidth: number;
	defaultTool: "pen" | "highlighter" | "eraser";
  }
  
  const DEFAULT_SETTINGS: PDFInkPluginSettings = {
	penColor: "#000000",
	penWidth: 2,
	defaultTool: "pen",
  };
  
  export default class PDFInkPlugin extends Plugin {
	settings: PDFInkPluginSettings;
  
	async onload() {
	  await this.loadSettings();
  
	  // Register custom view
	  this.registerView(
		VIEW_TYPE_PDFINK,
		(leaf: WorkspaceLeaf) => new PDFInkView(leaf)
	  );
  
	  // Ribbon
	  const ribbon = this.addRibbonIcon("pen-tool", "Open PDF Ink view", () =>
		this.openPDFInkView()
	  );
	  ribbon.addClass("pdf-ink-ribbon");
  
	  // Commands
	  this.addCommand({
		id: "open-pdf-ink-empty",
		name: "Open PDF Ink view (empty)",
		callback: () => this.openPDFInkView(),
	  });
  
	  this.addCommand({
		id: "open-active-pdf-with-ink",
		name: "Open current PDF with PDF Ink",
		checkCallback: (checking) => {
		  const file = this.app.workspace.getActiveFile();
		  const ok = !!file && file.extension.toLowerCase() === "pdf";
		  if (ok && !checking) this.openPDFInkView(file!);
		  return ok;
		},
	  });
  
	  // Settings tab
	  this.addSettingTab(new PDFInkSettingTab(this.app, this));
	}
  
	async onunload() {
	  this.app.workspace.detachLeavesOfType(VIEW_TYPE_PDFINK);
	}
  
	private async openPDFInkView(file?: TFile) {
	  // Reuse existing leaf if present
	  let leaf =
		this.app.workspace.getLeavesOfType(VIEW_TYPE_PDFINK)[0] ??
		this.app.workspace.getRightLeaf(false) ??
		this.app.workspace.getLeaf(true);
  
	  await leaf.setViewState({
		type: VIEW_TYPE_PDFINK,
		active: true,
		state: file ? { file: file.path } : {},
	  });
	  this.app.workspace.revealLeaf(leaf);
	}
  
	async loadSettings() {
	  this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}
  
	async saveSettings() {
	  await this.saveData(this.settings);
	}
  }
  
  class PDFInkSettingTab extends PluginSettingTab {
	plugin: PDFInkPlugin;
  
	constructor(app: App, plugin: PDFInkPlugin) {
	  super(app, plugin);
	  this.plugin = plugin;
	}
  
	display(): void {
	  const { containerEl } = this;
	  containerEl.empty();
  
	  containerEl.createEl("h2", { text: "PDF Ink Plugin Settings" });
  
	  new Setting(containerEl)
		.setName("Default pen color")
		.addColorPicker((cp) =>
		  cp
			.setValue(this.plugin.settings.penColor)
			.onChange(async (v) => {
			  this.plugin.settings.penColor = v;
			  await this.plugin.saveSettings();
			})
		);
  
	  new Setting(containerEl)
		.setName("Default pen width")
		.addSlider((s) =>
		  s
			.setLimits(1, 16, 1)
			.setValue(this.plugin.settings.penWidth)
			.setDynamicTooltip()
			.onChange(async (v) => {
			  this.plugin.settings.penWidth = v;
			  await this.plugin.saveSettings();
			})
		);
  
	  new Setting(containerEl)
		.setName("Default tool")
		.addDropdown((d) =>
		  d
			.addOption("pen", "Pen")
			.addOption("highlighter", "Highlighter")
			.addOption("eraser", "Eraser")
			.setValue(this.plugin.settings.defaultTool)
			.onChange(async (v: any) => {
			  this.plugin.settings.defaultTool = v;
			  await this.plugin.saveSettings();
			})
		);
	}
  }
  