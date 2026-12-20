sap.ui.define([
    "./BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/codeeditor/CodeEditor",
    "sap/m/Dialog",
    "sap/m/Button",
    "sap/m/VBox",
    "sap/m/VariantItem",
    "../model/formatter",
    "sap/m/p13n/Engine",

], (BaseController, JSONModel, Fragment, MessageBox, MessageToast, CodeEditor, Dialog, Button, VBox, VariantItem, formatter, Engine) => {
    "use strict";

    return BaseController.extend("com.zeim.fatturazionepassiva.controller.Home", {
        formatter: formatter,

        // onInit() {
        //     sap.ui.getCore().getEventBus().subscribe("fatture", "clearSelection", this._onClearSelection, this);

        //     // ViewModel (flow + contatori)
        //     var oViewModel = new sap.ui.model.json.JSONModel({
        //         counts: {
        //             All: 0,
        //             NotAllowed: 0,   // stato 0
        //             Working: 0,      // stato 1
        //             Parked: 0,       // stato 2
        //             Processed: 0,    // stato 3
        //         },
        //         ui: {
        //             canOpenCreateApps: false,
        //             canBlocca: false,
        //             canArchivia: false,
        //             canSblocca: false,
        //             canStorno: false,
        //             enableAssignCompany: false,
        //             rowContentHeight: 64
        //         }

        //     });
        //     this.getView().setModel(oViewModel, "viewModel");

        //     const oHomeFilters = new sap.ui.model.json.JSONModel({
        //         SupplierTokens: [],
        //         TipoDocAdeTokens: [],
        //         NomeFornitoreTokens: []
        //     });
        //     this.getView().setModel(oHomeFilters, "homeFilters");


        //     // Modello locale per la tabella
        //     var oFattureModel = new sap.ui.model.json.JSONModel({ results: [] });
        //     this.getView().setModel(oFattureModel, "fattureModel");
        //     debugger

        //     this.oFilterBar = this.byId("filterBar");

        //     // Inizializza paginazione
        //     this._pagination = {
        //         top: 200,
        //         skip: 0,
        //         hasMore: true,
        //         isLoading: false
        //     };


        //     // Se arrivo dal salvataggio fattura, il modello globale "homeFilter" esiste:
        //     // preseleziono il tab "Parcheggiate" e prefiltro la tabella sul numero documento dell'XML
        //     const oFilterModel = this.getOwnerComponent().getModel("homeFilter")
        //     if (oFilterModel) {
        //         const sNumDoc = oFilterModel.getProperty("/numDoc");
        //         const sTab = oFilterModel.getProperty("/selectedTab");
        //         //set value on filter
        //         debugger
        //         this.byId("inputNrDoc").setValue(sNumDoc)
        //         this.byId("idIconTabBar").setSelectedKey(sTab)
        //         //recupero dei filtri 
        //         const aFilters = this._buildMainFiltersFromFilterBar();
        //         debugger
        //         this._bindTable(true, aFilters);


        //     } else {
        //         // Primo caricamento
        //         this._bindTable();
        //     }


        //     this._registerForP13n(this.byId("idTreeTable"));

        //     const oTable = this.byId("idTreeTable");
        //     if (oTable) {
        //         this._aInitialColumnOrder = oTable.getColumns().slice(); // come in Archiviate
        //     }

        //     this._initVariantManagement();
        //     this._applyInitialVariant();
        //     Engine.getInstance().attachStateChange((oEvt) => {
        //         if (oEvt.getParameter("control") === this.byId("idTreeTable")) {
        //             this._updateRowHeight();
        //         }
        //     });
        //     this._updateRowHeight();
        // },
        onInit() {
            sap.ui.getCore().getEventBus().subscribe("fatture", "clearSelection", this._onClearSelection, this);

            // ViewModel (flow + contatori)
            var oViewModel = new sap.ui.model.json.JSONModel({
                counts: {
                    All: 0,
                    NotAllowed: 0,   // stato 0
                    Working: 0,      // stato 1
                    Parked: 0,       // stato 2
                    Processed: 0     // stato 3
                },
                ui: {
                    canOpenCreateApps: false,
                    canBlocca: false,
                    canArchivia: false,
                    canSblocca: false,
                    canStorno: false,
                    enableAssignCompany: false,
                    rowContentHeight: 64
                }
            });
            this.getView().setModel(oViewModel, "viewModel");

            const oHomeFilters = new sap.ui.model.json.JSONModel({
                SupplierTokens: [],
                TipoDocAdeTokens: [],
                NomeFornitoreTokens: []
            });
            this.getView().setModel(oHomeFilters, "homeFilters");

            // Modello locale per la tabella
            var oFattureModel = new sap.ui.model.json.JSONModel({ results: [] });
            this.getView().setModel(oFattureModel, "fattureModel");

            this.oFilterBar = this.byId("filterBar");

            // Inizializza paginazione
            this._pagination = {
                top: 200,
                skip: 0,
                hasMore: true,
                isLoading: false
            };

            this._registerForP13n(this.byId("idTreeTable"));

            const oTable = this.byId("idTreeTable");
            if (oTable) {
                this._aInitialColumnOrder = oTable.getColumns().slice(); // come in Archiviate
            }

            this._initVariantManagement();
            this._applyInitialVariant();
            Engine.getInstance().attachStateChange((oEvt) => {
                if (oEvt.getParameter("control") === this.byId("idTreeTable")) {
                    this._updateRowHeight();
                }
            });
            this._updateRowHeight();

            // Il caricamento dati parte dalla route
            this.getOwnerComponent().getRouter()
                .getRoute("RouteHome")
                .attachPatternMatched(this._onRouteMatched, this);
        },
        _onRouteMatched() {
            // Se arrivo dal salvataggio fattura, il modello globale "homeFilter" esiste:
            // preseleziono il tab "Parcheggiate" e prefiltro la tabella sul numero documento dell'XML
            const oFilterModel = this.getOwnerComponent().getModel("homeFilter");
            const sNumDoc = oFilterModel && oFilterModel.getProperty("/numDoc");
            if (!!oFilterModel && !!sNumDoc) {
                const sTab = oFilterModel.getProperty("/selectedTab");
                this.byId("inputNrDoc").setValue(sNumDoc);
                if (sTab) {
                    this.byId("idIconTabBar").setSelectedKey(sTab);
                }

                // Recupero i filtri dalla filter bar e ricarico la tabella da zero
                const aFilters = this._buildMainFiltersFromFilterBar();
                this._bindTable(true, aFilters);
                this.getIconTabFilterInfo()

                // Svuoto il modello per non riapplicare il filtro alle navigazioni successive
                oFilterModel.setData({ numDoc: "", selectedTab: "" });

                this._bLoaded = true;
            } else if (!this._bLoaded) {
                // Primo caricamento normale
                this._bindTable();
                this._bLoaded = true;
            }
        },
        _updateRowHeight: function () {
            const oTable = this.byId("idTreeTable");
            if (!oTable) return;

            const oCol = oTable.getColumns().find(
                (c) => c.data("p13nKey") === "TypeFatt_col"
            );
            const bVisible = !!(oCol && oCol.getVisible());

            this.getView().getModel("viewModel")
                .setProperty("/ui/rowContentHeight", bVisible ? 64 : 32);
        },


        _onClearSelection: function () {
            const oTable = this.byId("idTreeTable");
            if (oTable) oTable.clearSelection();
        },

        onExit: function () {
            sap.ui.getCore().getEventBus().unsubscribe(
                "fatture",
                "clearSelection",
                this._onClearSelection,
                this
            );
        },

        getHighlight: function (sStatus) {
            switch (sStatus) {
                case "G": // Verde
                    return "Success";
                case "Y": // Giallo
                    return "Warning";
                case "R": // Rosso
                    return "Error";
                default:
                    return "None";
            }
        },

        _calculateTotals(oData) {
            if (!oData?.Invoices) return;

            oData.Invoices.forEach(inv => {
                let docTotal = 0;

                if (inv.items?.length) {
                    inv.items.forEach(item => {
                        const qty = parseFloat((item.quantity || "0").replace(",", "."));
                        const price = parseFloat((item.unitPrice || "0").replace(",", "."));

                        const total = qty * price;
                        item.totalPrice = total.toFixed(2).replace(".", ",");
                        docTotal += total;
                    });
                }

                inv.totalPrice = docTotal.toFixed(2).replace(".", ",");
            });
        },

        onFilterBarSearch: async function () {
            const aFilters = this._buildMainFiltersFromFilterBar();

            const oTable = this.byId("idTreeTable");
            if (oTable) oTable.clearSelection();

            this.getView().getModel("viewModel").setProperty("/ui/canOpenCreateApps", false);
            this.getView().getModel("viewModel").setProperty("/ui/canBlocca", false);
            this.getView().getModel("viewModel").setProperty("/ui/canArchivia", false);
            this.getView().getModel("viewModel").setProperty("/ui/canStorno", false);
            this.getView().getModel("viewModel").setProperty("/ui/enableAssignCompany", false);

            await this._bindTable(true, aFilters);
            this.getIconTabFilterInfo()
        },
        getIconTabFilterInfo: function () {
            const oITB = this.byId("idIconTabBar");
            const sKey = oITB && oITB.getSelectedKey();
            let aFilters = [];
            switch (sKey) {
                case "NotAllowed":
                    aFilters.push(new sap.ui.model.Filter("StatoFattura", "EQ", "0"));
                    break;
                case "Working":
                    aFilters.push(new sap.ui.model.Filter("StatoFattura", "EQ", "1"));
                    break;
                case "Parked":
                    aFilters.push(new sap.ui.model.Filter("StatoFattura", "EQ", "2"))
                    break;
                case "Processed":
                    aFilters.push(new sap.ui.model.Filter("StatoFattura", "EQ", "3"))
                    break;

            }
            this.byId("idTreeTable").getBinding("rows").filter(aFilters);
        },

        _buildMainFiltersFromFilterBar: function () {
            const Filter = sap.ui.model.Filter;
            const FO = sap.ui.model.FilterOperator;
            const aFilters = [];

            const sSoc = this.byId("selectSocieta") && this.byId("selectSocieta").getSelectedKey();
            if (sSoc) aFilters.push(new Filter("CompanyCode", FO.EQ, sSoc));

            const aForn = this._getTokenKeys("multiInputFornitore");
            if (aForn.length === 1) {
                aFilters.push(new Filter("SupplierCode", FO.EQ, aForn[0]));
            } else if (aForn.length > 1) {
                aFilters.push(new Filter(aForn.map(v => new Filter("SupplierCode", FO.EQ, v)), false));
            }

            const nomeFornitore = this.byId("inputNomeFornitore") && (this.byId("inputNomeFornitore").getValue() || "").trim();
            if (nomeFornitore) aFilters.push(new Filter("SupplierName", FO.Contains, nomeFornitore.toUpperCase()));


            const sCF = this.byId("inputCodFiscale") && (this.byId("inputCodFiscale").getValue() || "").trim();
            if (sCF) aFilters.push(new Filter("CodiceFiscale", FO.Contains, sCF));

            const sPiva = this.byId("inputPartitaIva") && (this.byId("inputPartitaIva").getValue() || "").trim();
            if (sPiva) aFilters.push(new Filter("PartitaIVAcee", FO.Contains, sPiva));

            const aTipoAde = this._getTokenKeys("multiInputTipoDocAdE");
            if (aTipoAde.length === 1) {
                aFilters.push(new Filter("TipoDocAdE", FO.EQ, aTipoAde[0]));
            } else if (aTipoAde.length > 1) {
                aFilters.push(new Filter(aTipoAde.map(v => new Filter("TipoDocAdE", FO.EQ, v)), false));
            }

            const sNrDoc = this.byId("inputNrDoc") && (this.byId("inputNrDoc").getValue() || "").trim();
            if (sNrDoc) aFilters.push(new Filter("NumeroFattura", FO.Contains, sNrDoc.toUpperCase()));

            const oDRDoc = this.byId("dateRangePicker2");
            if (oDRDoc) {
                const dFrom = oDRDoc.getDateValue();
                const dTo = oDRDoc.getSecondDateValue();
                if (dFrom && dTo) {
                    const d1 = new Date(dFrom.getTime()); d1.setHours(0, 0, 0, 0);
                    const d2 = new Date(dTo.getTime()); d2.setHours(23, 59, 59, 999);
                    aFilters.push(new Filter("DataFattura", FO.BT, d1, d2));
                }
            }

            const oDRRic = this.byId("dateRangePicker");
            if (oDRRic) {
                const dFrom = oDRRic.getDateValue();
                const dTo = oDRRic.getSecondDateValue();
                if (dFrom && dTo) {
                    const d1 = new Date(dFrom.getTime()); d1.setHours(0, 0, 0, 0);
                    const d2 = new Date(dTo.getTime()); d2.setHours(23, 59, 59, 999);
                    aFilters.push(new Filter("DataSDI", FO.BT, d1, d2));
                }
            }

            const sCodDest = this.byId("inputCodiceDestinatario") && (this.byId("inputCodiceDestinatario").getValue() || "").trim();
            if (sCodDest) aFilters.push(new Filter("CodDestinatario", FO.Contains, sCodDest));

            const sNrInvio = this.byId("inputNrInvioSdi") && (this.byId("inputNrInvioSdi").getValue() || "").trim();
            if (sNrInvio) aFilters.push(new Filter("NumeroSDI", FO.Contains, sNrInvio));

            // (opzionale ma consigliato) applica anche il filtro stato in base alla tab selezionata
            // const oITB = this.byId("idIconTabBar");
            // const sKey = oITB && oITB.getSelectedKey();
            // if (sKey === "NotAllowed") aFilters.push(new Filter("StatoFattura", FO.EQ, "0"));
            // if (sKey === "Working") aFilters.push(new Filter("StatoFattura", FO.EQ, "1"));
            // if (sKey === "Parked") aFilters.push(new Filter("StatoFattura", FO.EQ, "2"));
            // if (sKey === "Processed") aFilters.push(new Filter("StatoFattura", FO.EQ, "3"));

            return aFilters;
        },

        onFilterBarClear: function () {
            const oVM = this.getView().getModel("viewModel");

            // 1) reset UI state
            oVM.setProperty("/ui/canOpenCreateApps", false);
            oVM.setProperty("/ui/canBlocca", false);
            oVM.setProperty("/ui/canArchivia", false);
            oVM.setProperty("/ui/canSblocca", false);
            oVM.setProperty("/ui/canStorno", false);
            oVM.setProperty("/ui/enableAssignCompany", false);

            // 2) reset model dei token
            const oHomeFilters = this.getView().getModel("homeFilters");
            if (oHomeFilters) {
                oHomeFilters.setProperty("/SupplierTokens", []);
                oHomeFilters.setProperty("/TipoDocAdeTokens", []);
                oHomeFilters.setProperty("/NomeFornitoreTokens", []);
                oHomeFilters.refresh(true);
            }

            // 3) svuota davvero i campi della FilterBar
            const oSelSoc = this.byId("selectSocieta");
            if (oSelSoc) oSelSoc.setSelectedKey("");

            const oMIFor = this.byId("multiInputFornitore");
            if (oMIFor) {
                oMIFor.removeAllTokens();
                oMIFor.setValue("");
            }

            const oMINomeFornitore = this.byId("inputNomeFornitore");
            if (oMINomeFornitore) oMINomeFornitore.setValue("");

            const oInpCF = this.byId("inputCodFiscale");
            if (oInpCF) oInpCF.setValue("");

            const oInpPiva = this.byId("inputPartitaIva");
            if (oInpPiva) oInpPiva.setValue("");

            const oMITipo = this.byId("multiInputTipoDocAdE");
            if (oMITipo) {
                oMITipo.removeAllTokens();
                oMITipo.setValue("");
            }

            const oInpNrDoc = this.byId("inputNrDoc");
            if (oInpNrDoc) oInpNrDoc.setValue("");

            const oDRDoc = this.byId("dateRangePicker2");
            if (oDRDoc) {
                oDRDoc.setDateValue(null);
                oDRDoc.setSecondDateValue(null);
                oDRDoc.setValue("");
            }

            const oDRRic = this.byId("dateRangePicker");
            if (oDRRic) {
                oDRRic.setDateValue(null);
                oDRRic.setSecondDateValue(null);
                oDRRic.setValue("");
            }

            const oInpCodDest = this.byId("inputCodiceDestinatario");
            if (oInpCodDest) oInpCodDest.setValue("");

            const oInpNrInvio = this.byId("inputNrInvioSdi");
            if (oInpNrInvio) oInpNrInvio.setValue("");

            // 4) reset filtri server-side
            this._currentFilters = [];

            // 5) reset tab
            const oITB = this.byId("idIconTabBar");
            if (oITB) oITB.setSelectedKey("All");

            // 6) clear selezione tabella
            const oTable = this.byId("idTreeTable");
            if (oTable) oTable.clearSelection();

            // 7) ricarica senza filtri
            this._bindTable(true, []);
        },



        _bindTable: function (bReset = true, aFilters) {
            const oODataModel = this.getOwnerComponent().getModel("mainService");
            const oFattureModel = this.getView().getModel("fattureModel");

            if (Array.isArray(aFilters)) {
                this._currentFilters = aFilters;
            }
            const aUseFilters = this._currentFilters || [];

            if (bReset) {
                this._pagination.skip = 0;
                this._pagination.hasMore = true;
                oFattureModel.setData({ results: [] });
            }

            if (!this._pagination.hasMore || this._pagination.isLoading) return;

            this._pagination.isLoading = true;
            sap.ui.core.BusyIndicator.show(0);

            const sPath = "/zeim_lista_fatture_passive";

            oODataModel.read(sPath, {
                filters: aUseFilters,
                urlParameters: {
                    "$top": this._pagination.top,
                    "$skip": this._pagination.skip
                },
                success: (oData) => {
                    const aOld = oFattureModel.getProperty("/results") || [];
                    const aNew = oData.results || [];

                    oFattureModel.setProperty("/results", aOld.concat(aNew));

                    const aRows = oFattureModel.getProperty("/results") || [];
                    this._updateCounts(aRows);

                    this._pagination.skip += aNew.length;
                    this._pagination.hasMore = aNew.length === this._pagination.top;
                    this._pagination.isLoading = false;

                    sap.ui.core.BusyIndicator.hide();

                    if (this._pagination.hasMore) {
                        setTimeout(() => this._bindTable(false), 50);
                    }
                },
                error: () => {
                    this._pagination.isLoading = false;
                    this._pagination.hasMore = false;
                    sap.ui.core.BusyIndicator.hide();
                    sap.m.MessageToast.show("Errore nel caricamento fatture.");
                }
            });
        },



        _updateCounts: function (aRows) {
            const counts = {
                All: aRows.length,
                NotAllowed: 0,
                Working: 0,
                Parked: 0,
                Processed: 0,
                Error: 0
            };

            aRows.forEach(item => {
                switch (item.StatoFattura) {
                    case "0":
                        counts.NotAllowed++;
                        break;
                    case "1":
                        counts.Working++;
                        break;
                    case "2":
                        counts.Parked++;
                        break;
                    case "3":
                        counts.Processed++;
                        break;
                }
            });

            this.getView().getModel("viewModel").setProperty("/counts", counts);
        },



        _onBeforeShow() {

            const oModel = this.getView().getModel();

            oModel.setProperty("/SelectedInvoice", null);

            const aInvoices = oModel.getProperty("/Invoices") || [];
            aInvoices.forEach(inv => inv.selected = false);
            oModel.setProperty("/Invoices", aInvoices);

            // reset visuale
            this.byId("idTreeTable").clearSelection();
        },

        onAfterRendering() {
            const oFilter = this.getView().byId("filterBar");
            if (oFilter && oFilter._btnSearch) oFilter._btnSearch.setText("Avvio");
        },

        onShowErrorDialog(oEvent) {
            const oContext = oEvent.getSource().getBindingContext();
            const oInvoice = oContext.getObject();

            if (!oInvoice.multiSuppliers || oInvoice.multiSuppliers.length <= 1) {
                sap.m.MessageBox.warning(oInvoice.warningText || "Errore generico nella fattura.");
                return;
            }

            if (!this._oSupplierDialog) {
                sap.ui.core.Fragment.load({
                    id: this.getView().getId(),
                    name: "fatturazione.elettronica.passiva.view.fragments.scegliFornitore",
                    controller: this
                }).then(oDialog => {
                    this._oSupplierDialog = oDialog;
                    this.getView().addDependent(oDialog);

                    const oModel = new sap.ui.model.json.JSONModel(oInvoice.multiSuppliers);
                    oDialog.setModel(oModel);
                    oDialog.open();
                });
            } else {
                const oModel = new sap.ui.model.json.JSONModel(oInvoice.multiSuppliers);
                this._oSupplierDialog.setModel(oModel);
                this._oSupplierDialog.open();
            }

            this._oSelectedInvoiceForSupplier = oInvoice;
        },
        onFatturaLogisticaButtonPress: function (oEvent) {
            let oCtx = null;
            const oRow = oEvent?.getParameter && oEvent.getParameter("row");
            if (oRow) {
                oCtx = oRow.getBindingContext("fattureModel");
            }

            if (!oCtx) {
                const oTable = this.byId("idTreeTable");
                const aSel = oTable.getSelectedIndices();

                if (!aSel || aSel.length === 0) {
                    sap.m.MessageToast.show("Seleziona una fattura.");
                    return;
                }
                if (aSel.length > 1) {
                    sap.m.MessageToast.show("Seleziona una sola fattura.");
                    return;
                }

                oCtx = oTable.getContextByIndex(aSel[0]);
            }

            if (!oCtx) {
                sap.m.MessageToast.show("Context non trovato");
                return;
            }

            const oSelected = oCtx.getObject() || {};
            if (!oSelected.Id) {
                sap.m.MessageToast.show("ID mancante sulla riga selezionata.");
                return;
            }

            const bNeedChooseSupplier =
                String(oSelected.StatoFattura) === "1" &&
                String(oSelected.SupplierStatus) === "2";

            const proceed = (oSelectedWithChoice) => {
                sap.ui.getCore().setModel(
                    new sap.ui.model.json.JSONModel({ SelectedInvoice: oSelectedWithChoice }),
                    "SelectedInvoiceModel"
                );

                const oRouter = sap.ui.core.UIComponent.getRouterFor(this);
                //SelectedSupplierCode

                if (oRow) {
                    oRouter.navTo("DettaglioDisplay", { invoiceId: String(oSelectedWithChoice.Id) });
                } else {
                    oRouter.navTo("Dettaglio", { invoiceId: String(oSelectedWithChoice.Id), supplierCode: oSelectedWithChoice?.SelectedSupplierCode || oSelectedWithChoice.SupplierCode });
                }
            };

            if (!bNeedChooseSupplier) {
                proceed(oSelected);
                return;
            }

            this._openChooseSupplierDialog(oSelected)
                .then((oChosen) => {
                    if (!oChosen) return;
                    const oEnhanced = Object.assign({}, oSelected, {
                        SelectedSupplierCode: oChosen.SupplierCode || oChosen.Supplier || oChosen.SupplierCode,
                        SelectedSupplierName: oChosen.SupplierName || oChosen.SupplierDescription || oChosen.Name || oChosen.SupplierName
                    });
                    proceed(oEnhanced);
                })
                .catch(() => {
                    sap.m.MessageToast.show("Errore nel caricamento fornitori.");
                });
        },

        _readPossibleSuppliersForInvoice: function (oRow) {
            const oODataModel = this.getOwnerComponent().getModel("mainService");

            const sCompanyCode = this._odataStr(oRow.CompanyCode);
            const sPartitaIVA = this._odataStr(oRow.PartitaIVA || oRow.PartitaIVAcee);
            const sCodFisc = this._odataStr(oRow.CodiceFiscale);

            if (!sCompanyCode || !sPartitaIVA) {
                return Promise.resolve([]);
            }

            const sPath =
                `/zeim_get_supplier_code(` +
                `CompanyCode='${sCompanyCode}',` +
                `PartitaIVA='${sPartitaIVA}',` +
                `CodiceFiscale='${sCodFisc}'` +
                `)/Set`;

            return new Promise((resolve, reject) => {
                oODataModel.read(sPath, {
                    success: (oData) => resolve((oData && oData.results) ? oData.results : []),
                    error: reject
                });
            });
        },

        _openChooseSupplierDialog: function (oInvoiceRow) {
            if (!this._oChooseSupplierModel) {
                this._oChooseSupplierModel = new sap.ui.model.json.JSONModel({ results: [] });
            }

            if (!this._oChooseSupplierDialog) {
                const oList = new sap.m.List({
                    mode: "SingleSelectMaster",
                    items: {
                        path: "/results",
                        template: new sap.m.CustomListItem({
                            content: new sap.m.VBox({
                                width: "100%",
                                items: [
                                    new sap.m.Text({
                                        text: "{SupplierName}",
                                        wrapping: false
                                    }).addStyleClass("sapMTextBold"),

                                    new sap.m.Text({
                                        text: "{= 'Codice: ' + ${SupplierCode} }"
                                    }),

                                    new sap.m.Text({
                                        text: "{= 'Partita IVA: ' + ${PartIVAcee} }"
                                    }),

                                    new sap.m.Text({
                                        text: "{= 'Codice Fiscale: ' + ${CodFiscale}  }"
                                    }),

                                    new sap.m.Text({
                                        text: "{= 'Nr. Partita IVA: ' + ${NrPartIVA} }"
                                    })
                                ]
                            }).addStyleClass("sapUiTinyMarginTop sapUiTinyMarginBottom")
                        })
                    }
                });

                oList.setModel(this._oChooseSupplierModel);

                const oBtnOk = new sap.m.Button({
                    text: "Conferma",
                    type: "Emphasized",
                    enabled: false,
                    press: () => {
                        const oItem = oList.getSelectedItem();
                        const oCtx = oItem && oItem.getBindingContext();
                        const oObj = oCtx && oCtx.getObject();
                        this._oChooseSupplierDialog.close();
                        this._resolveChooseSupplier && this._resolveChooseSupplier(oObj || null);
                    }
                });

                oList.attachSelectionChange(() => {
                    oBtnOk.setEnabled(!!oList.getSelectedItem());
                });

                this._oChooseSupplierDialog = new sap.m.Dialog({
                    title: "Seleziona fornitore",
                    contentWidth: "560px",
                    resizable: true,
                    draggable: true,
                    content: [
                        new sap.m.VBox({
                            width: "100%",
                            items: [
                                new sap.m.Text({ text: "La fattura ha più fornitori possibili. Selezionane uno per proseguire." })
                                    .addStyleClass("sapUiTinyMarginBottom"),
                                oList
                            ]
                        }).addStyleClass("sapUiContentPadding")
                    ],
                    beginButton: oBtnOk,
                    endButton: new sap.m.Button({
                        text: "Annulla",
                        press: () => {
                            this._oChooseSupplierDialog.close();

                            // 👇 DESELEZIONA RIGA
                            const oTable = this.byId("idTreeTable");
                            if (oTable) {
                                oTable.clearSelection();
                            }

                            // opzionale: reset bottoni footer
                            this.getView()
                                .getModel("viewModel")
                                .setProperty("/ui/canOpenCreateApps", false);

                            this._resolveChooseSupplier && this._resolveChooseSupplier(null);
                        }
                    }),

                    afterClose: () => {
                        oList.removeSelections(true);
                        oBtnOk.setEnabled(false);
                    }
                });
                this._oChooseSupplierDialog.addStyleClass("sapUiContentPadding");
                this.getView().addDependent(this._oChooseSupplierDialog);
            }

            sap.ui.core.BusyIndicator.show(0);

            return this._readPossibleSuppliersForInvoice(oInvoiceRow)
                .then((aRes) => {
                    sap.ui.core.BusyIndicator.hide();

                    const aClean = (aRes || []).map(r => ({
                        SupplierCode: r.SupplierCode,
                        SupplierName: r.SupplierName,
                        PartIVAcee: r.PartIVAcee,
                        CodFiscale: r.CodFiscale,
                        NrPartIVA: r.NrPartIVA
                    })).filter(r => r.SupplierCode || r.SupplierName);

                    this._oChooseSupplierModel.setData({ results: aClean }, true);

                    if (!aClean.length) {
                        sap.m.MessageBox.warning("Nessun fornitore trovato per la fattura selezionata.");
                        return null;
                    }

                    this._oChooseSupplierDialog.open();

                    return new Promise((resolve) => {
                        this._resolveChooseSupplier = resolve;
                    });
                })
                .catch((e) => {
                    sap.ui.core.BusyIndicator.hide();
                    throw e;
                });
        },



        onValueHelpSocieta: function () {
            sap.ui.require([
                "com/zeim/fatturazionepassiva/controller/helpers/ValueHelpHandler"
            ], function (VH) {
                VH.openValueHelp(
                    this,
                    "com.zeim.fatturazionepassiva.view.fragments.ValueHelpDialogFilterbarSocieta",
                    "Societa",
                    "/ZR_EIM_COMPANY",
                    {
                        key: "CompanyCode",
                        desc: "CompanyName",
                        keyProp: "CompanyCode",
                        maxKeyLength: 10, // regola: oltre 10 char non filtrare su Customer
                        filterProps: ["Customer", "OrganizationBPName1", "CityName"],
                        columns: [
                            { label: "Cliente", path: "Customer" },
                            { label: "Descrizione", path: "OrganizationBPName1" },
                            { label: "Città", path: "CityName" }
                        ],
                        multiInputId: "multiInput"
                    }
                );
            }.bind(this));
        },
        onValueHelpFornitore: function () {
            sap.ui.require(["com/zeim/fatturazionepassiva/controller/helpers/ValueHelpHandler"], function (VH) {

                VH.openValueHelp(
                    this,
                    "com.zeim.fatturazionepassiva.view.fragments.ValueHelpDialogFilterbarFornitore",
                    "Fornitore",
                    "/zeim_search_supplier_data",
                    {
                        vhId: "HOME_FORN",
                        key: "Supplier",
                        desc: "SupplierName",
                        keyProp: "Supplier",
                        filterProps: ["Supplier", "SupplierName", "Country"],
                        columns: [
                            { label: "Fornitore", path: "Supplier" },
                            { label: "Nome Fornitore", path: "SupplierName" },
                            { label: "Paese", path: "Country" }
                        ],
                        targetModelName: "homeFilters",
                        tokensPath: "/SupplierTokens",
                        multiInputId: "multiInputFornitore",
                    }
                );

            }.bind(this));
        },

        onValueHelpNomeFornitore: function () {
            sap.ui.require(["com/zeim/fatturazionepassiva/controller/helpers/ValueHelpHandler"], function (VH) {

                VH.openValueHelp(
                    this,
                    "com.zeim.fatturazionepassiva.view.fragments.ValueHelpDialogFilterbarFornitore",
                    "Fornitore",
                    "/zeim_search_supplier_data",
                    {
                        vhId: "HOME_FORN",
                        key: "SupplierName",
                        desc: "SupplierName",
                        keyProp: "Supplier",
                        filterProps: ["Supplier", "SupplierName", "Country"],
                        columns: [
                            { label: "Fornitore", path: "Supplier" },
                            { label: "Nome Fornitore", path: "SupplierName" },
                            { label: "Paese", path: "Country" }
                        ],
                        targetModelName: "homeFilters",
                        tokensPath: "/NomeFornitoreTokens",
                        multiInputId: "multiInputNomeFornitore",
                    }
                );

            }.bind(this));
        },
        onValueHelpTipoDocAde: function () {
            sap.ui.require([
                "com/zeim/fatturazionepassiva/controller/helpers/ValueHelpHandler"
            ], function (VH) {
                VH.openValueHelp(
                    this,
                    "com.zeim.fatturazionepassiva.view.fragments.ValueHelpDialogFilterbarTipoDocAde",
                    "TipoDocAde",
                    "/ZC_EIM_BLADE",
                    {
                        key: "BlartAde",
                        desc: "Descrizione",
                        keyProp: "BlartAde",
                        maxKeyLength: 10,
                        filterProps: ["BlartAde", "Descrizione"],
                        columns: [
                            { label: "Tipo Doc. AdE", path: "BlartAde" },
                            { label: "Descrizione", path: "Descrizione" }
                        ],
                        multiInputId: "multiInputTipoDocAdE"
                    }
                );
            }.bind(this));
        },

        onIconTabSelect: function (oEvent) {
            const sKey = oEvent.getParameter("key");
            const oTable = this.byId("idTreeTable");
            const oBinding = oTable.getBinding("rows");
            if (!oBinding) return;

            const Filter = sap.ui.model.Filter;
            let aFilters = [];

            switch (sKey) {
                case "NotAllowed":   // stato 0
                    aFilters = [new Filter("StatoFattura", "EQ", "0")];
                    break;

                case "Working":      // stato 1
                    aFilters = [new Filter("StatoFattura", "EQ", "1")];
                    break;

                case "Parked":       // stato 2
                    aFilters = [new Filter("StatoFattura", "EQ", "2")];
                    break;

                case "Processed":    // stato 3
                    aFilters = [new Filter("StatoFattura", "EQ", "3")];
                    break;

                case "All":
                default:
                    aFilters = []; // Nessun filtro
                    break;
            }

            // Applica filtro sulla tabella
            oBinding.filter(aFilters);
        },
        onBloccaFatturaButtonPress: async function () {

            const oTable = this.byId("idTreeTable");
            const aSel = oTable.getSelectedIndices() || [];

            if (aSel.length === 0) {
                sap.m.MessageToast.show("Seleziona una fattura da bloccare.");
                return;
            }

            if (aSel.length > 1) {
                sap.m.MessageToast.show("Puoi bloccare una sola fattura alla volta.");
                return;
            }

            const iIndex = aSel[0];
            const oCtx = oTable.getContextByIndex(iIndex);
            if (!oCtx) {
                sap.m.MessageToast.show("Impossibile determinare la riga selezionata.");
                return;
            }

            const oJson = this.getView().getModel("fattureModel");
            this._sBloccaRowPath = oCtx.getPath();

            const oRow = oCtx.getObject() || {};
            if (!oRow.Id) {
                sap.m.MessageToast.show("ID mancante sulla riga selezionata.");
                return;
            }

            const oODataModel = this.getOwnerComponent().getModel("mainService");

            sap.ui.core.BusyIndicator.show(0);

            try {

                const oServer = await this._readRicercaFatturaPassiva(oODataModel, oRow);

                if (!oServer) {
                    sap.ui.core.BusyIndicator.hide();
                    sap.m.MessageBox.warning("Fattura non trovata sul backend.");
                    return;
                }

                if (oServer.CodBlocco === true) {

                    // allineo UI
                    oJson.setProperty(this._sBloccaRowPath + "/CodBlocco", true);
                    oJson.setProperty(this._sBloccaRowPath + "/MotivoBlocco", oServer.MotivoBlocco || "");
                    oJson.updateBindings(true);

                    sap.ui.core.BusyIndicator.hide();

                    sap.m.MessageBox.warning(
                        "La fattura risulta già bloccata da un altro utente.",
                        {
                            title: "Dati aggiornati",
                            onClose: function () {
                                oTable.clearSelection();
                            }
                        }
                    );

                    return;
                }

                sap.ui.core.BusyIndicator.hide();

            } catch (e) {
                sap.ui.core.BusyIndicator.hide();
                sap.m.MessageBox.error("Errore durante la verifica del blocco.");
                return;
            }

            this._openBloccaDialogSingle(oRow.Id);
        },

        _openBloccaDialogSingle: function (sId) {
            if (!this._oBloccaDialog) {

                this._oMotivoInput = new sap.m.TextArea({
                    width: "100%",
                    rows: 4,
                    maxLength: 60,
                    placeholder: "Inserisci la motivazione del blocco...",
                    liveChange: (oEvent) => {
                        const sValRaw = oEvent.getParameter("value") || "";

                        // Il bottone si abilita solo se c'è contenuto reale (non solo spazi)
                        this._oBloccaConfirmBtn.setEnabled(sValRaw.trim().length > 0);
                    }
                });

                this._oBloccaConfirmBtn = new sap.m.Button({
                    text: "Conferma blocco",
                    type: "Emphasized",
                    enabled: false,
                    press: async () => {
                        const sValRaw = this._oMotivoInput.getValue() || ""; // NO trim (spazi inclusi)
                        const sMotivoToSave = sValRaw.trim();                // trim solo per salvataggio

                        if (!sMotivoToSave) {
                            sap.m.MessageToast.show("Inserisci una motivazione.");
                            return;
                        }

                        // Anche se maxLength blocca già, manteniamo comunque la validazione
                        if (sValRaw.length > 60) {
                            sap.m.MessageBox.warning("Motivo troppo lungo (max 60 caratteri, spazi inclusi).");
                            return;
                        }

                        this._oBloccaDialog.close();
                        await this._bloccaFatturaSingola(this._sBloccaId, sMotivoToSave);
                    }
                });

                this._oBloccaDialog = new sap.m.Dialog({
                    title: "Blocca fattura",
                    contentWidth: "560px",
                    resizable: true,
                    draggable: true,
                    horizontalScrolling: false,
                    content: [
                        new sap.m.VBox({
                            width: "100%",
                            items: [
                                new sap.m.Text({ text: "Motivazione blocco (max 60 caratteri)" })
                                    .addStyleClass("sapUiTinyMarginBottom"),
                                this._oMotivoInput
                            ]
                        })
                    ],
                    beginButton: this._oBloccaConfirmBtn,
                    endButton: new sap.m.Button({
                        text: "Annulla",
                        press: () => this._oBloccaDialog.close()
                    }),
                    afterClose: () => {
                        this._oMotivoInput.setValue("");
                        this._oBloccaConfirmBtn.setEnabled(false);
                    }
                });

                // Padding vero (come da test)
                this._oBloccaDialog.addStyleClass("sapUiContentPadding");

                this.getView().addDependent(this._oBloccaDialog);
            }

            this._sBloccaId = sId;
            this._oBloccaDialog.open();
        },


        _bloccaFatturaSingola: async function (sId, sMotivo) {
            const oODataModel = this.getOwnerComponent().getModel("mainService");

            try {
                this.getView().setBusyIndicatorDelay(0);
                this.getView().setBusy(true)
                await this._putBloccoMotivo(oODataModel, sId, sMotivo);
            } catch (e) {
                sap.m.MessageBox.error("Errore nel blocco fattura (PUT).");
                return;
            } finally {
                this.getView().setBusy(false)
            }

            try {
                const oJson = this.getView().getModel("fattureModel");
                if (this._sBloccaRowPath) {
                    oJson.setProperty(this._sBloccaRowPath + "/CodBlocco", true);

                    oJson.setProperty(this._sBloccaRowPath + "/MotivoBlocco", sMotivo);

                    oJson.refresh(true);
                }

                this.byId("idTreeTable").clearSelection();

                sap.m.MessageToast.show("Fattura bloccata con successo.");
            } catch {
                sap.m.MessageToast.show("Blocco eseguito, ma aggiornamento UI parziale.");
            }
        },

        _putBloccoMotivo: function (oODataModel, sId, sMotivo) {
            const sPath = oODataModel.createKey("/ZC_EIM_FPXML", { ID: sId });

            const oPayload = {
                Blocco: true,
                Motivo: sMotivo
            };

            return new Promise((resolve, reject) => {
                oODataModel.update(sPath, oPayload, {
                    merge: true,
                    success: resolve,
                    error: reject
                });
            });
        },

        onSbloccaFatturaButtonPress: function () {
            const oTable = this.byId("idTreeTable");
            const aSelectedIndices = oTable.getSelectedIndices();

            if (aSelectedIndices.length === 0) {
                sap.m.MessageToast.show("Seleziona una fattura da sbloccare.");
                return;
            }
            if (aSelectedIndices.length > 1) {
                sap.m.MessageToast.show("Puoi sbloccare una sola fattura alla volta.");
                return;
            }

            const iIndex = aSelectedIndices[0];
            const oJson = this.getView().getModel("fattureModel");
            this._sSbloccaRowPath = `/results/${iIndex}`;

            const oRow = oJson.getProperty(this._sSbloccaRowPath);
            console.log(oRow);
            if (!oRow || !oRow.Id) {
                sap.m.MessageToast.show("ID mancante sulla riga selezionata.");
                return;
            }

            if (!oRow.CodBlocco) {
                sap.m.MessageToast.show("La fattura selezionata non risulta bloccata.");
                return;
            }

            this._openSbloccaDialogSingle(oRow.Id);
        },

        _openSbloccaDialogSingle: function (sId) {
            if (!this._oSbloccaDialog) {
                this._oSbloccaConfirmBtn = new sap.m.Button({
                    text: "Conferma sblocco",
                    type: "Emphasized",
                    press: async () => {
                        this._oSbloccaDialog.close();
                        await this._sbloccaFatturaSingola(this._sSbloccaId);
                    }
                });

                this._oSbloccaDialog = new sap.m.Dialog({
                    title: "Sblocca fattura",
                    contentWidth: "560px",
                    resizable: true,
                    draggable: true,
                    horizontalScrolling: false,
                    content: [
                        new sap.m.VBox({
                            width: "100%",
                            items: [
                                new sap.m.Text({
                                    text: "Confermi lo sblocco della fattura selezionata?"
                                })
                            ]
                        })
                    ],
                    beginButton: this._oSbloccaConfirmBtn,
                    endButton: new sap.m.Button({
                        text: "Annulla",
                        press: () => this._oSbloccaDialog.close()
                    })
                });

                this._oSbloccaDialog.addStyleClass("sapUiContentPadding");
                this.getView().addDependent(this._oSbloccaDialog);
            }

            this._sSbloccaId = sId;
            this._oSbloccaDialog.open();
        },

        _sbloccaFatturaSingola: async function (sId) {
            const oODataModel = this.getOwnerComponent().getModel("mainService");

            try {
                this.getView().setBusyIndicatorDelay(0);
                this.getView().setBusy(true)

                await this._putSblocca(oODataModel, sId);

                const oJson = this.getView().getModel("fattureModel");
                if (this._sSbloccaRowPath) {
                    oJson.setProperty(this._sSbloccaRowPath + "/CodBlocco", false);
                    oJson.setProperty(this._sSbloccaRowPath + "/MotivoBlocco", "");
                    oJson.refresh(true);
                }

                this.byId("idTreeTable").clearSelection();
                sap.m.MessageToast.show("Fattura sbloccata con successo.");
            } catch (e) {
                console.error(e);
                sap.m.MessageBox.error("Errore nello sblocco fattura.");
            } finally {
                this.getView().setBusy(false)
            }
        },

        _putSblocca: function (oODataModel, sId) {
            const sPath = oODataModel.createKey("/ZC_EIM_FPXML", { ID: sId });

            const oPayload = {
                Blocco: false,
                Motivo: ""
            };

            return new Promise((resolve, reject) => {
                oODataModel.update(sPath, oPayload, {
                    merge: true,
                    success: resolve,
                    error: reject
                });
            });
        },



        onExit: function () {
            if (this._oXmlDialog) {
                this._oXmlDialog.destroy();
                this._oXmlDialog = null;
                this._oXmlEditor = null;
            }
            if (this._oBloccaDialog) {
                this._oBloccaDialog.destroy();
                this._oBloccaDialog = null;
                this._oMotivoInput = null;
                this._oBloccaConfirmBtn = null;
                this._sBloccaId = null;
            }

            if (this._oSbloccaDialog) {
                this._oSbloccaDialog.destroy();
                this._oSbloccaDialog = null;
                this._oSbloccaConfirmBtn = null;
                this._sSbloccaId = null;
            }
        },

        //Navigazione verso app standard di creazione

        onFatturaContabileButtonPress: async function () {
            try {
                const table = this.byId("idTreeTable")
                let { SupplierCode } = table.getContextByIndex(table.getSelectedIndex()).getObject()
                const oCrossAppNav = await sap.ushell.Container.getServiceAsync("CrossApplicationNavigation");

                const sHash = oCrossAppNav.hrefForExternal({
                    target: {
                        semanticObject: "Supplier",
                        action: "createIncomingInvoice"
                    },
                    params: {
                        Supplier: SupplierCode,
                    }
                });

                const sFullUrl = window.location.origin + "/ui" + sHash

                window.open(sFullUrl, "_blank");

            } catch (err) {
                console.error("Errore nella navigazione Cross-App:", err);
                sap.m.MessageBox.error("Impossibile aprire l'app Customer - Manage.");
            }
        },

        onFatturaLogisticaMiroButtonPress: async function () {
            try {
                const table = this.byId("idTreeTable")
                let { FiscalYear, DocumentNumber } = table.getContextByIndex(table.getSelectedIndex()).getObject()
                const oCrossAppNav = await sap.ushell.Container.getServiceAsync("CrossApplicationNavigation");

                const sHash = oCrossAppNav.hrefForExternal({
                    target: {
                        semanticObject: "SupplierInvoice",
                        action: "createAdvanced"
                    },
                    params: {
                        SupplierInvoice: DocumentNumber,
                        FiscalYear
                    }
                });

                const sFullUrl = window.location.origin + "/ui" + sHash

                window.open(sFullUrl, "_blank")
            } catch (err) {
                console.error("Errore nella navigazione Cross-App:", err);
                sap.m.MessageBox.error("Impossibile aprire l'app Create Invoice - Advanced.")
            }
        },




        // onFinanceDocumentLinkPress: async function (oEvent) {
        //     try {
        //         const oContext = oEvent.getSource().getBindingContext("fattureModel");
        //         if (!oContext) {
        //             sap.m.MessageToast.show("Impossibile determinare il cliente selezionato.");
        //             return;
        //         }

        //         const oData = oContext.getObject();
        //         const belnr = oData.FinanceDocument;
        //         const bukrs = oData.CompanyCode;
        //         const gjahr = oData.FiscalYear;

        //         const Navigation = await sap.ushell.Container.getServiceAsync("Navigation");

        //         const sHref = await Navigation.getHref({
        //             target: {
        //                 semanticObject: "AccountingDocument",
        //                 action: "manageV2"
        //             },
        //             params: {
        //                 AccountingDocument: belnr,
        //                 CompanyCode: bukrs,
        //                 FiscalYear: gjahr

        //             }
        //         });

        //         console.log(" Navigazione FLP:", sHref);

        //         window.open(sHref, "_blank");
        //     } catch (err) {
        //         console.error("Errore nella navigazione Cross-App:", err);
        //     }
        // },


        // onVisualizzaPDF: async function (oEvent) {
        //     const oCtx = oEvent.getSource().getBindingContext("fattureModel");
        //     const oDataModel = this.getOwnerComponent().getModel("mainService");

        //     if (!oCtx) {
        //         sap.m.MessageToast.show("Impossibile determinare la riga selezionata.");
        //         return;
        //     }

        //     const oRow = oCtx.getObject() || {};
        //     const sFileName = oRow.FileName;

        //     if (!sFileName) {
        //         sap.m.MessageToast.show("FileName mancante sulla riga.");
        //         return;
        //     }

        //     const sPath = oDataModel.createKey("/ZEIM_PDFFATTURA", { FileName: sFileName });

        //     sap.ui.core.BusyIndicator.show(0);

        //     try {
        //         const oResponse = await new Promise((resolve, reject) => {
        //             oDataModel.read(sPath, {
        //                 success: resolve,
        //                 error: reject
        //             });
        //         });

        //         sap.ui.core.BusyIndicator.hide();

        //         if (!oResponse || !oResponse.Data) {
        //             sap.m.MessageToast.show("Nessun PDF disponibile per questo documento");
        //             return;
        //         }

        //         const pdfDataUrl = "data:application/pdf;base64," + oResponse.Data;

        //         const oIframe = new sap.ui.core.HTML({
        //             content: `<iframe src="${pdfDataUrl}" width="100%" height="700px" style="border:none;"></iframe>`
        //         });

        //         const oDialog = new sap.m.Dialog({
        //             title: "Visualizza Fattura (PDF)",
        //             contentWidth: "90%",
        //             contentHeight: "100%",
        //             resizable: true,
        //             draggable: true,
        //             content: [oIframe],
        //             beginButton: new sap.m.Button({
        //                 text: "Chiudi",
        //                 press: function () { oDialog.close(); }
        //             }),
        //             afterClose: function () { oDialog.destroy(); }
        //         });

        //         oDialog.open();

        //     } catch (err) {
        //         sap.ui.core.BusyIndicator.hide();
        //         console.error("Errore durante la lettura del PDF:", err);

        //         const sMsg = err?.message || err?.responseText || "Errore nel recupero del PDF dal backend.";
        //         sap.m.MessageBox.error(sMsg);
        //     }
        // },

        onStornoFatturaButtonPress: async function () {
            const oTable = this.byId("idTreeTable");
            const aSelected = oTable.getSelectedIndices();

            if (!aSelected || aSelected.length === 0) {
                sap.m.MessageToast.show("Seleziona una fattura.");
                return;
            }
            if (aSelected.length > 1) {
                sap.m.MessageToast.show("Seleziona una sola fattura.");
                return;
            }

            const oCtx = oTable.getContextByIndex(aSelected[0]);
            if (!oCtx) {
                sap.m.MessageToast.show("Impossibile determinare la riga selezionata.");
                return;
            }

            const oRow = oCtx.getObject() || {};
            const sTipo = oRow.TipoFattura; // "M" = logistica, altrimenti contabile


            const openAndClear = (url) => {
                oTable.clearSelection();
                this.getView().getModel("viewModel").setProperty("/ui/canOpenCreateApps", false);
                window.open(url, "_blank");
            };

            try {
                // LOGISTICA -> SupplierInvoice-changeAdvanced
                if (sTipo === "M") {
                    const sSupplierInvoice = oRow.DocumentNumber;
                    const sFiscalYear = oRow.FiscalYear;

                    if (!sSupplierInvoice || !sFiscalYear) {
                        sap.m.MessageToast.show("Dati mancanti: SupplierInvoice / FiscalYear.");
                        return;
                    }

                    const oCrossAppNav = await sap.ushell.Container.getServiceAsync("CrossApplicationNavigation");

                    const sHash = oCrossAppNav.hrefForExternal({
                        target: { semanticObject: "SupplierInvoice", action: "changeAdvanced" },
                        params: {
                            SupplierInvoice: sSupplierInvoice,
                            FiscalYear: sFiscalYear,
                            FCLLayout: "MidColumnFullScreen"
                        }
                    });

                    if (!sHash) {
                        sap.m.MessageToast.show("Inbound SupplierInvoice-changeAdvanced non trovato.");
                        return;
                    }

                    openAndClear(sHash);
                    return;
                }

                // CONTABILE -> AccountingDocument-manageV2 con entity path
                const belnr = oRow.FinanceDocument || oRow.DocumentNumber;
                const bukrs = oRow.CompanyCode;
                const gjahr = oRow.FiscalYear;

                if (!belnr || !bukrs || !gjahr) {
                    sap.m.MessageToast.show("Dati mancanti: AccountingDocument / CompanyCode / FiscalYear.");
                    return;
                }

                const oCrossAppNav = await sap.ushell.Container.getServiceAsync("CrossApplicationNavigation");
                const sHash = oCrossAppNav.hrefForExternal({
                    target: { semanticObject: "AccountingDocument", action: "manageV2" },
                    params: {
                        AccountingDocument: belnr,
                        CompanyCode: bukrs,
                        FiscalYear: gjahr,
                        "sap-app-origin-hint": "",
                        FCLLayout: "MidColumnFullScreen"
                    }
                });

                if (!sHash) {
                    sap.m.MessageToast.show("Inbound AccountingDocument-manageV2 non trovato.");
                    return;
                }

                openAndClear(sHash);

            } catch (e) {
                console.error(e);
                sap.m.MessageBox.error("Errore nella navigazione verso l'app di storno.");
            }
        },


        onRowSelectionChange: function () {
            const oTable = this.byId("idTreeTable");
            const aSel = oTable.getSelectedIndices() || [];
            const oVM = this.getView().getModel("viewModel");

            const aRows = aSel
                .map(i => oTable.getContextByIndex(i))
                .filter(Boolean)
                .map(ctx => ctx.getObject() || {});

            const iCount = aRows.length;
            const oSingle = iCount === 1 ? aRows[0] : null;

            const bCanStorno = !!(oSingle && oSingle.StatoFattura === "3");

            const bCanBlocca = !!(oSingle && oSingle.StatoFattura && oSingle.StatoFattura !== "3");

            const bCanArchivia = iCount > 0 && aRows.every(r => r.Archiviato === true);

            const bCanOpenCreateApps = !!(oSingle && oSingle.StatoFattura === "1");

            const bCanAssegnaSocieta = iCount === 1 && !(oSingle.CompanyCode);

            oVM.setProperty("/ui/canStorno", bCanStorno);
            oVM.setProperty("/ui/canBlocca", bCanBlocca);
            oVM.setProperty("/ui/canArchivia", bCanArchivia);
            oVM.setProperty("/ui/canOpenCreateApps", bCanOpenCreateApps);
            oVM.setProperty("/ui/enableAssignCompany", bCanAssegnaSocieta);
        },


        onArchiviaFatturaButtonPress: async function () {

            const oTable = this.byId("idTreeTable");
            const aSelectedIndices = oTable.getSelectedIndices() || [];

            if (!aSelectedIndices.length) {
                sap.m.MessageToast.show("Seleziona almeno una fattura.");
                return;
            }

            const aContexts = aSelectedIndices.map(i => oTable.getContextByIndex(i)).filter(Boolean);
            const aRows = aContexts.map(ctx => ctx.getObject() || {});

            const oODataModel = this.getOwnerComponent().getModel("mainService");


            try {
                this.getView().setBusyIndicatorDelay(0);
                this.getView().setBusy(true)
                const aAlreadyArchivedIds = [];

                for (let i = 0; i < aRows.length; i++) {
                    const oServer = await this._readRicercaFatturaPassiva(oODataModel, aRows[i]);
                    if (!oServer) continue;

                    if (String(oServer.StatoFattura) === "4") {
                        aAlreadyArchivedIds.push(aRows[i].Id);
                    }
                }


                if (aAlreadyArchivedIds.length) {

                    this._removeRowsByIds(aAlreadyArchivedIds);

                    oTable.clearSelection();
                    this.getView().getModel("viewModel").setProperty("/ui/canArchivia", false);

                    sap.m.MessageBox.warning(
                        "Una o più fatture risultano già archiviate da un altro utente e sono state rimosse dalla lista.",
                        { title: "Dati aggiornati" }
                    );

                    return;
                }

            } catch (e) {
                sap.ui.core.BusyIndicator.hide();
                sap.m.MessageBox.error("Errore durante la verifica archiviazione.");
                return;
            }
            finally {
                this.getView().setBusy(false)
            }

            sap.m.MessageBox.confirm(
                `Confermi l'archiviazione di ${aRows.length} fattura/e?`,
                {
                    actions: [sap.m.MessageBox.Action.OK, sap.m.MessageBox.Action.CANCEL],
                    emphasizedAction: sap.m.MessageBox.Action.OK,
                    onClose: async (sAction) => {
                        if (sAction !== sap.m.MessageBox.Action.OK) return;

                        try {
                            await this._archiviaFattureMassive(aRows);
                            oTable.clearSelection();
                            this.getView().getModel("viewModel").setProperty("/ui/canArchivia", false);
                            sap.m.MessageToast.show("Archiviazione completata.");
                        } catch (e) {
                            sap.m.MessageBox.error("Errore durante l'archiviazione.");
                        }
                    }
                }
            );
        },


        _removeRowsByIds: function (aIds) {
            const oJson = this.getView().getModel("fattureModel");
            const aAll = oJson.getProperty("/results") || [];
            const aIdSet = new Set((aIds || []).filter(Boolean).map(String));

            const aNew = aAll.filter(r => !aIdSet.has(String(r.Id)));

            oJson.setProperty("/results", aNew);
            this._updateCounts(aNew);
            oJson.refresh(true);
        },

        _archiviaFattureMassive: async function (aRows) {

            const oODataModel = this.getOwnerComponent().getModel("mainService");

            try {
                this.getView().setBusyIndicatorDelay(0);
                this.getView().setBusy(true)
                await Promise.all(aRows.map(r => this._putArchivia(oODataModel, r.Id)));

                const aIds = aRows.map(r => r.Id);
                this._removeRowsByIds(aIds);

            } finally {
                this.getView().setBusy(false)
            }
        },

        _putArchivia: function (oODataModel, sId) {
            const sPath = oODataModel.createKey("/ZC_EIM_FPXML", { ID: sId });

            const oPayload = {
                Archv: true
            };

            return new Promise((resolve, reject) => {
                oODataModel.update(sPath, oPayload, {
                    merge: true,
                    success: resolve,
                    error: reject
                });
            });
        },

        // onAnnullaArchiviazioneButtonPress: function () {
        //     const oArchModel = new sap.ui.model.json.JSONModel({ results: [] });
        //     this.getView().setModel(oArchModel, "archModel");
        //     const oArchFilters = new sap.ui.model.json.JSONModel({
        //         CompanyCode: "",
        //         SupplierTokens: [],
        //         TipoDocAdeTokens: [],
        //         NumeroFattura: "",
        //         DataFatturaFrom: null,
        //         DataFatturaTo: null
        //     });
        //     this.getView().setModel(oArchFilters, "archFilters");
        //     sap.ui.core.Fragment.load({
        //         id: this.getView().getId(),
        //         name: "com.zeim.fatturazionepassiva.view.fragments.AnnullaArchiviazioneDialog",
        //         controller: this
        //     }).then(function (oDialog) {
        //         this._oAnnullaArchiviaDialog = oDialog;
        //         this.getView().addDependent(oDialog);

        //         oDialog.open();
        //         this._loadArchiviatiOnce();
        //     }.bind(this));
        // },
        onAnnullaArchiviazioneButtonPress: function () {
            const oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            oRouter.navTo("Archiviate");
        },


        onClearArchiviati: function () {
            const oTable = this.byId("archTable");
            if (oTable) oTable.clearSelection();

            const oSelSoc = this.byId("archSelectSocieta");
            if (oSelSoc) oSelSoc.setSelectedKey("");

            const oMIFor = this.byId("archMultiInputFornitore");
            if (oMIFor) oMIFor.removeAllTokens();

            const oMITipo = this.byId("archMultiInputTipoDocAdE");
            if (oMITipo) oMITipo.removeAllTokens();

            const oInpNum = this.byId("archInputNumeroFattura");
            if (oInpNum) oInpNum.setValue("");

            const oDRS = this.byId("archDrsDataFattura");
            if (oDRS) {
                oDRS.setDateValue(null);
                oDRS.setSecondDateValue(null);
                oDRS.setValue("");
            }

            this._archCurrentFilters = [];

            this.onSearchArchiviati();
        },

        onUnarchiveSelected: function () {
            const oTable = this.byId("archTable");
            if (!oTable) return;

            const aSel = oTable.getSelectedIndices() || [];
            if (!aSel.length) {
                sap.m.MessageToast.show("Seleziona almeno una fattura.");
                return;
            }

            const oArchModel = this.getView().getModel("archModel");
            const aIds = aSel.map((i) => {
                const oCtx = oTable.getContextByIndex(i);
                const sPath = oCtx && oCtx.getPath();
                const oRow = sPath ? oArchModel.getProperty(sPath) : null;
                return oRow && oRow.Id;
            }).filter(Boolean);

            if (!aIds.length) {
                sap.m.MessageToast.show("ID mancanti sulle righe selezionate.");
                return;
            }

            sap.m.MessageBox.confirm(`Confermi l'annullamento archiviazione per ${aIds.length} fattura/e?`, {
                actions: [sap.m.MessageBox.Action.OK, sap.m.MessageBox.Action.CANCEL],
                emphasizedAction: sap.m.MessageBox.Action.OK,
                onClose: function (sAction) {
                    if (sAction !== sap.m.MessageBox.Action.OK) return;

                    this.getView().setBusyIndicatorDelay(0);
                    this.getView().setBusy(true)

                    this._unarchiveByIds(aIds).then((res) => {
                        const aOk = res.ok || [];
                        const aKo = res.ko || [];

                        const aAll = oArchModel.getProperty("/results") || [];
                        oArchModel.setProperty("/results", aAll.filter(r => !aOk.includes(r.Id)));
                        oArchModel.refresh(true);

                        oTable.clearSelection();

                        this._bindTable(true);

                        if (aKo.length) {
                            sap.m.MessageBox.warning(`Annullate ${aOk.length} fatture, ${aKo.length} in errore.`);
                        } else {
                            sap.m.MessageToast.show("Archiviazione annullata.");
                        }
                    }).catch(() => {
                        sap.m.MessageBox.error("Errore durante annullamento archiviazione.");
                    }).finally(() => {
                        this.getView().setBusy(false)
                    });

                }.bind(this)
            });
        },


        _loadArchiviatiOnce: function () {
            const oODataModel = this.getOwnerComponent().getModel("mainService");
            const oArchModel = this.getView().getModel("archModel");
            if (!oODataModel || !oArchModel) return Promise.resolve();

            sap.ui.core.BusyIndicator.show(0);

            const aFilters = this._buildArchiviatiFilters();

            return new Promise((resolve, reject) => {
                oODataModel.read("/zeim_lista_fatture_archiviate", {
                    filters: aFilters,
                    urlParameters: { "$top": 5000, "$skip": 0 },
                    success: (oData) => {
                        oArchModel.setData({ results: (oData && oData.results) ? oData.results : [] }, true);
                        sap.ui.core.BusyIndicator.hide();
                        resolve();
                    },
                    error: () => {
                        sap.ui.core.BusyIndicator.hide();
                        reject();
                    },
                });
            });
        },




        _buildArchiviatiFilters: function () {
            const Filter = sap.ui.model.Filter;
            const FO = sap.ui.model.FilterOperator;
            const aFilters = [];

            const sCompany = this.byId("archSelectSocieta") && this.byId("archSelectSocieta").getSelectedKey();
            if (sCompany) aFilters.push(new Filter("CompanyCode", FO.EQ, sCompany));

            const aSuppliers = this._getTokenKeys("archMultiInputFornitore");
            if (aSuppliers.length === 1) {
                aFilters.push(new Filter("SupplierCode", FO.EQ, aSuppliers[0]));
            } else if (aSuppliers.length > 1) {
                aFilters.push(new Filter(aSuppliers.map(v => new Filter("SupplierCode", FO.EQ, v)), false));
            }

            const aTipoAde = this._getTokenKeys("archMultiInputTipoDocAdE");
            if (aTipoAde.length === 1) {
                aFilters.push(new Filter("TipoDocAdE", FO.EQ, aTipoAde[0]));
            } else if (aTipoAde.length > 1) {
                aFilters.push(new Filter(aTipoAde.map(v => new Filter("TipoDocAdE", FO.EQ, v)), false));
            }

            const sNumero = this.byId("archInputNumeroFattura") && this.byId("archInputNumeroFattura").getValue();
            if (sNumero) aFilters.push(new Filter("NumeroFattura", FO.Contains, sNumero));

            const oDRS = this.byId("archDrsDataFattura");
            if (oDRS) {
                const dFrom = oDRS.getDateValue();
                const dTo = oDRS.getSecondDateValue();
                if (dFrom && dTo) {
                    const d1 = new Date(dFrom.getTime()); d1.setHours(0, 0, 0, 0);
                    const d2 = new Date(dTo.getTime()); d2.setHours(23, 59, 59, 999);
                    aFilters.push(new Filter("DataFattura", FO.BT, d1, d2));
                }
            }

            return aFilters;
        },

        _getTokenKeys: function (sId) {
            const oMI = this.byId(sId);
            if (!oMI) return [];

            const aValues = [];

            // 1. Token già presenti
            (oMI.getTokens() || []).forEach(function (oToken) {
                const sKey = (oToken.getKey && oToken.getKey()) || oToken.getText();
                if (sKey) {
                    aValues.push(String(sKey).trim());
                }
            });

            // 2. Valore digitato manualmente nel MultiInput
            const sManualValue = oMI.getValue && oMI.getValue();
            if (sManualValue && sManualValue.trim()) {
                aValues.push(sManualValue.trim());
            }

            // 3. Rimuove duplicati
            return Array.from(new Set(aValues.filter(Boolean)));
        },




        _unarchiveByIds: async function (aIds) {
            const oODataModel = this.getOwnerComponent().getModel("mainService");

            const runOne = (sId) => {
                const sPath = oODataModel.createKey("/ZC_EIM_FPXML", { ID: sId });
                return new Promise((resolve, reject) => {
                    oODataModel.update(sPath, { Archv: false }, {
                        merge: true,
                        success: () => resolve(sId),
                        error: (err) => reject({ id: sId, err })
                    });
                });
            };

            const aRes = await Promise.allSettled(aIds.map(runOne));
            const ok = aRes.filter(r => r.status === "fulfilled").map(r_1 => r_1.value);
            const ko = aRes.filter(r_2 => r_2.status === "rejected").map(r_3 => r_3.reason.id);
            if (ok.length === 0) throw new Error("ALL_FAILED");
            return { ok, ko };
        },

        onCloseAnnullaArchiviazione: function () {
            if (this._oAnnullaArchiviaDialog) {
                this._oAnnullaArchiviaDialog.close();
                this._oAnnullaArchiviaDialog.destroy();
                this._oAnnullaArchiviaDialog = null;
            }

            const oArchModel = this.getView().getModel("archModel");
            if (oArchModel) this.getView().setModel(null, "archModel");
        },

        onAssegnaSocietaButtonPress: async function () {

            const oTable = this.byId("idTreeTable");
            const aSel = oTable.getSelectedIndices() || [];

            if (aSel.length !== 1) {
                sap.m.MessageToast.show("Seleziona una sola fattura.");
                return;
            }

            const iIndex = aSel[0];
            const oCtx = oTable.getContextByIndex(iIndex);
            if (!oCtx) {
                sap.m.MessageToast.show("Impossibile determinare la riga selezionata.");
                return;
            }

            const oJson = this.getView().getModel("fattureModel");
            const sRowPath = oCtx.getPath();
            const oRow = oCtx.getObject() || {};

            if (!oRow.Id) {
                sap.m.MessageToast.show("ID mancante sulla riga selezionata.");
                return;
            }

            const oODataModel = this.getOwnerComponent().getModel("mainService");

            sap.ui.core.BusyIndicator.show(0);

            try {

                const oFresh = await this._readFPXMLById(oODataModel, oRow.Id);
                const sBukrsServer = (oFresh?.Bukrs || "").toString().trim();

                // 🔎 Controllo reale su Bukrs backend
                if (sBukrsServer) {

                    // Allineo la UI
                    oJson.setProperty(sRowPath + "/CompanyCode", sBukrsServer);
                    oJson.updateBindings(true);

                    sap.ui.core.BusyIndicator.hide();

                    sap.m.MessageBox.warning(
                        "La fattura risulta già assegnata ad una società da un altro utente.",
                        {
                            title: "Dati aggiornati",
                            onClose: function () {
                                oTable.clearSelection();
                                this.getView()
                                    .getModel("viewModel")
                                    .setProperty("/ui/enableAssignCompany", false);
                            }.bind(this)
                        }
                    );

                    return;
                }

                sap.ui.core.BusyIndicator.hide();

            } catch (e) {
                sap.ui.core.BusyIndicator.hide();
                sap.m.MessageBox.error("Errore durante la verifica della società.");
                return;
            }

            // Se arrivo qui, Bukrs è ancora vuoto → posso assegnare

            sap.ui.require(
                ["com/zeim/fatturazionepassiva/controller/helpers/ValueHelpHandler"],
                function (VH) {

                    VH.openValueHelp(
                        this,
                        "com.zeim.fatturazionepassiva.view.fragments.ValueHelpDialogFilterbarSocieta",
                        "mainService",
                        "/ZR_EIM_COMPANY",
                        {
                            key: "CompanyCode",
                            desc: "CompanyCodeName",
                            keyProp: "CompanyCode",
                            filterProps: ["CompanyCode", "CompanyCodeName"],
                            columns: [
                                { label: "Società", path: "CompanyCode" },
                                { label: "Descrizione", path: "CompanyCodeName" }
                            ],
                            onOk: async function (oSel) {

                                const sCompany = (oSel?.key || "").toString().trim();

                                if (!sCompany) {
                                    sap.m.MessageToast.show("Seleziona una società.");
                                    return;
                                }

                                await this._putAssegnaSocieta(oODataModel, oRow.Id, sCompany);

                                // Aggiorno la UI coerentemente
                                oJson.setProperty(sRowPath + "/CompanyCode", sCompany);
                                oJson.updateBindings(true);

                                oTable.clearSelection();
                                this.getView()
                                    .getModel("viewModel")
                                    .setProperty("/ui/enableAssignCompany", false);

                                sap.m.MessageToast.show("Società assegnata correttamente.");
                            }.bind(this)
                        }
                    );

                }.bind(this)
            );
        },

        _readRicercaFatturaPassiva: function (oODataModel, oRow) {
            const sCompanyCode = this._odataStr(oRow.CompanyCode);
            const sNumero = this._odataStr(oRow.NumeroFattura);
            const sTipoDocAdE = this._odataStr(oRow.TipoDocAdE);
            const sPartitaIVA = this._odataStr(oRow.PartitaIVA || oRow.PartitaIVAcee);
            const sCodFisc = this._odataStr(oRow.CodiceFiscale); // può essere ""

            const sDataLiteral = this._toODataDateTimeLiteral(oRow.DataFattura);
            if (!sCompanyCode || !sNumero || !sTipoDocAdE || !sPartitaIVA || !sDataLiteral) {
                return Promise.resolve(null);
            }

            const sPath =
                `/zeim_ricerca_fattura_passiva(` +
                `CompanyCode='${sCompanyCode}',` +
                `NumeroFattura='${sNumero}',` +
                `DataFattura=${sDataLiteral},` +
                `TipoDocAdE='${sTipoDocAdE}',` +
                `PartitaIVA='${sPartitaIVA}',` +
                `CodiceFiscale='${sCodFisc}'` +
                `)/Set`;

            return new Promise((resolve, reject) => {
                oODataModel.read(sPath, {
                    success: function (oData) {
                        resolve((oData && oData.results && oData.results[0]) || null);
                    },
                    error: reject
                });
            });
        },

        _odataStr: function (v) {
            const s = String(v ?? "").replace(/'/g, "''");
            return encodeURIComponent(s);
        },

        _toODataDateTimeLiteral: function (v) {
            if (!v) return "";

            const oDate = (v instanceof Date) ? v : new Date(v);
            if (isNaN(oDate.getTime())) return "";

            const yyyy = oDate.getFullYear();
            const mm = String(oDate.getMonth() + 1).padStart(2, "0");
            const dd = String(oDate.getDate()).padStart(2, "0");

            // Nota: i ":" vanno encodati per evitare "Invalid URI segment" in batch
            return `datetime'${yyyy}-${mm}-${dd}T00%3A00%3A00'`;
        },


        _readFPXMLById: function (oODataModel, sId) {

            const sPath = oODataModel.createKey("/ZC_EIM_FPXML", { ID: sId });

            return new Promise((resolve, reject) => {
                oODataModel.read(sPath, {
                    success: function (oData) {
                        resolve(oData || {});
                    },
                    error: function (e) {
                        reject(e);
                    }
                });
            });
        },

        _putAssegnaSocieta: function (oODataModel, sId, sBukrs) {

            const sPath = oODataModel.createKey("/ZC_EIM_FPXML", { ID: sId });

            sap.ui.core.BusyIndicator.show(0);

            return new Promise((resolve, reject) => {
                oODataModel.update(
                    sPath,
                    { Bukrs: sBukrs },
                    {
                        merge: true,
                        success: function (oData) {
                            sap.ui.core.BusyIndicator.hide();
                            resolve(oData);
                        },
                        error: function (e) {
                            sap.ui.core.BusyIndicator.hide();
                            sap.m.MessageBox.error("Errore durante l'assegnazione della società.");
                            reject(e);
                        }
                    }
                );
            });
        },

        onSearchArchiviati: function () {
            const oODataModel = this.getOwnerComponent().getModel("mainService");
            const oArchModel = this.getView().getModel("archModel");
            const oTable = this.byId("archTable");

            if (oTable) oTable.clearSelection();
            if (!oODataModel || !oArchModel) return;

            const aFilters = this._buildArchiviatiFilters();

            sap.ui.core.BusyIndicator.show(0);

            oODataModel.read("/zeim_lista_fatture_archiviate", {
                filters: aFilters,
                urlParameters: {
                    "$top": 200,
                    "$skip": 0
                },
                success: (oData) => {
                    sap.ui.core.BusyIndicator.hide();
                    const aRes = (oData && oData.results) ? oData.results : [];
                    oArchModel.setProperty("/results", aRes);
                    oArchModel.refresh(true);
                },
                error: () => {
                    sap.ui.core.BusyIndicator.hide();
                    sap.m.MessageBox.error("Errore durante la ricerca delle fatture archiviate.");
                }
            });
        },
        _getColumnLayoutConfig: function () {
            return [
                // { id: "idTipoAllegatoColumn", text: "Allegato" },
                // { id: "idXmlColumn", text: "XML" },
                // { id: "idPdfColumn", text: "Fattura" },
                { id: "idNumeroDocumentoColumn", text: "N. doc." },
                { id: "idEsercizioColumn", text: "Esercizio" },
                { id: "idSemaforoColumn", text: "Stato" },
                { id: "idTipoFatturaColumn", text: "Tipo Fattura" },
                { id: "idSocietaColumn", text: "Società" },
                { id: "idNomeSocietaColumn", text: "Nome della società" },
                { id: "idStatoColumn", text: "Stato Fornitore" },
                { id: "idCodiceFornitoreColumn", text: "Fornitore" },
                { id: "idNomeFornitoreColumn", text: "Nome Fornitore" },
                { id: "idTipoDocumentoColumn", text: "Tipo Fatt" },
                { id: "idTipoDocumentoDescrColumn", text: "Descrizione" },
                { id: "idNumeroFatturaColumn", text: "N. Fat Fornitore" },
                { id: "idDataFatturaColumn", text: "Data Fat" },
                { id: "idDivisaColumn", text: "Divisa" },
                { id: "idCausaleColumn", text: "Causale" },
                { id: "idImportoTotaleColumn", text: "Importo totale" },
                { id: "idImponibileColumn", text: "Imponibile" },
                { id: "idFinanceDocumentColumn", text: "Doc Contabile" },
                { id: "idPostingDateColumn", text: "Data registr." },
                { id: "idDocumentTypeColumn", text: "Tipo SAP" },
                { id: "idDataPagamentoColumn", text: "Data Pagamento" },
                { id: "idMotivazioneBloccoColumn", text: "Motivazione Blocco" },
                { id: "idBloccoColumn", text: "Blocco" }
            ];
        },

        onOpenColumnLayoutDialog: function () {
            var aConfig = this._getColumnLayoutConfig();

            var oList = new sap.m.List({
                mode: "MultiSelect",
                includeItemInSelection: true
            });

            aConfig.forEach(function (oColumnConfig) {
                var oColumn = this.byId(oColumnConfig.id);

                if (!oColumn) {
                    return;
                }

                oList.addItem(new sap.m.StandardListItem({
                    title: oColumnConfig.text,
                    selected: oColumn.getVisible()
                }).data("columnId", oColumnConfig.id));
            }.bind(this));

            var oDialog = new sap.m.Dialog({
                title: "Layout colonne",
                contentWidth: "420px",
                contentHeight: "520px",
                resizable: true,
                draggable: true,
                content: [oList],
                beginButton: new sap.m.Button({
                    text: "Applica",
                    type: "Emphasized",
                    press: function () {
                        oList.getItems().forEach(function (oItem) {
                            var sColumnId = oItem.data("columnId");
                            var oColumn = this.byId(sColumnId);

                            if (oColumn) {
                                oColumn.setVisible(oItem.getSelected());
                            }
                        }.bind(this));

                        oDialog.close();
                    }.bind(this)
                }),
                endButton: new sap.m.Button({
                    text: "Annulla",
                    press: function () {
                        oDialog.close();
                    }
                }),
                afterClose: function () {
                    oDialog.destroy();
                }
            });

            this.getView().addDependent(oDialog);
            oDialog.open();
        },

        //varianti
        _getVariantManagementControl: function () {
            return this.byId("variantManagement");
        },

        _getVariantStorageKey: function () {
            return "ZEIM_FATTURAZIONE_PASSIVA_VARIANTS";
        },

        _getVariantData: function () {
            const sStorageKey = this._getVariantStorageKey();
            try {
                const sValue = localStorage.getItem(sStorageKey);
                if (!sValue) {
                    return { variants: {}, defaultVariantKey: "", lastSelectedKey: "" };
                }
                const oData = JSON.parse(sValue);
                return {
                    variants: oData.variants || {},
                    defaultVariantKey: oData.defaultVariantKey || "",
                    lastSelectedKey: oData.lastSelectedKey || ""
                };
            } catch (error) {
                console.error("Errore lettura varianti:", error);
                return { variants: {}, defaultVariantKey: "", lastSelectedKey: "" };
            }
        },

        _setVariantData: function (oData) {
            try {
                localStorage.setItem(this._getVariantStorageKey(), JSON.stringify(oData));
            } catch (error) {
                console.error("Errore salvataggio varianti:", error);
                sap.m.MessageToast.show("Impossibile salvare il layout.");
            }
        },

        _initVariantManagement: function () {
            const oVM = this._getVariantManagementControl();
            if (!oVM) {
                console.warn("VariantManagement non trovato");
                return;
            }

            const oData = this._getVariantData();
            oVM.removeAllItems();

            Object.keys(oData.variants || {}).forEach((sKey) => {
                const oVariant = oData.variants[sKey];
                oVM.addItem(new VariantItem({
                    key: sKey,
                    title: oVariant.name,
                    remove: true,
                    rename: true,
                    changeable: true
                }));
            });

            const sSelected =
                (oData.defaultVariantKey && oData.variants[oData.defaultVariantKey] && oData.defaultVariantKey) ||
                "";

            if (oData.defaultVariantKey && oData.variants[oData.defaultVariantKey]) {
                oVM.setDefaultKey(oData.defaultVariantKey);
            }
            if (sSelected) {
                oVM.setSelectedKey(sSelected);
            }
        },

        _applyInitialVariant: function () {
            const oVM = this._getVariantManagementControl();
            const oData = this._getVariantData();
            const oTable = this.byId("idTreeTable");
            const sKey = oData.defaultVariantKey

            if (sKey && oData.variants[sKey]) {
                oVM.setSelectedKey(sKey);
                this._applyTableLayout(oData.variants[sKey].layout, oTable);
            } else {
                this._resetToStandardTableLayout();
            }
        },

        onVariantSave: function (oEvent) {
            const oVM = oEvent.getSource();
            const oData = this._getVariantData();
            const sName = oEvent.getParameter("name");
            let sKey = oEvent.getParameter("key");
            const bOverwrite = oEvent.getParameter("overwrite");
            const bDefault = oEvent.getParameter("def");

            if (!sName) return;

            if (!sKey && bOverwrite) {
                sKey = Object.keys(oData.variants).find(
                    (sExistingKey) => oData.variants[sExistingKey].name === sName
                );
            }
            if (!sKey) {
                sKey = "VARIANT_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
            }

            oData.variants[sKey] = {
                key: sKey,
                name: sName,
                layout: this._getCurrentTableLayout(this.byId("idTreeTable"))
            };

            if (bDefault) {
                oData.defaultVariantKey = sKey;
            }
            oData.lastSelectedKey = sKey;
            this._setVariantData(oData);

            const oExistingItem = oVM.getItems().find((oItem) => oItem.getKey() === sKey);
            if (oExistingItem) {
                oExistingItem.setTitle(sName);
            } else {
                oVM.addItem(new VariantItem({
                    key: sKey,
                    title: sName,
                    remove: true,
                    rename: true,
                    changeable: true
                }));
            }

            oVM.setSelectedKey(sKey);
            if (oData.defaultVariantKey) {
                oVM.setDefaultKey(oData.defaultVariantKey);
            }

            sap.m.MessageToast.show("Layout salvato.");
        },

        onVariantSelect: function (oEvent) {
            const sKey = oEvent.getParameter("key");
            const oData = this._getVariantData();
            const oVariant = oData.variants[sKey];

            if (!sKey || !oVariant || !oVariant.layout) {
                oData.lastSelectedKey = "";
                this._setVariantData(oData);
                this._resetToStandardTableLayout();
                this._updateRowHeight();
                return;
            }

            oData.lastSelectedKey = sKey;
            this._setVariantData(oData);
            this._applyTableLayout(oVariant.layout, this.byId("idTreeTable"));
            this._updateRowHeight();
        },

        onVariantManage: function (oEvent) {
            const oVM = oEvent.getSource();
            const oData = this._getVariantData();
            const oTable = this.byId("idTreeTable");

            const aDeleted = oEvent.getParameter("deleted") || [];
            const aRenamed = oEvent.getParameter("renamed") || [];
            const sDefaultKey = oEvent.getParameter("def");

            const sCurrentKey = oVM.getSelectedKey();
            let bCurrentDeleted = false;

            aDeleted.forEach((sKey) => {
                delete oData.variants[sKey];
                if (oData.defaultVariantKey === sKey) oData.defaultVariantKey = "";
                if (oData.lastSelectedKey === sKey) oData.lastSelectedKey = "";
                if (sCurrentKey === sKey) bCurrentDeleted = true;
            });

            aRenamed.forEach((oRenamed) => {
                if (typeof oRenamed === "object" && oRenamed.key && oData.variants[oRenamed.key]) {
                    oData.variants[oRenamed.key].name = oRenamed.name;
                }
            });

            if (sDefaultKey === false) {
                oData.defaultVariantKey = "";
            } else if (typeof sDefaultKey === "string" && oData.variants[sDefaultKey]) {
                oData.defaultVariantKey = sDefaultKey;
            }
            if (oData.defaultVariantKey && !oData.variants[oData.defaultVariantKey]) {
                oData.defaultVariantKey = "";
            }
            if (oData.lastSelectedKey && !oData.variants[oData.lastSelectedKey]) {
                oData.lastSelectedKey = "";
            }

            this._setVariantData(oData);
            this._initVariantManagement();

            if (bCurrentDeleted) {
                const sFallbackKey = oData.defaultVariantKey;

                if (sFallbackKey && oData.variants[sFallbackKey]) {
                    oVM.setSelectedKey(sFallbackKey);
                    oData.lastSelectedKey = sFallbackKey;
                    this._setVariantData(oData);
                    this._applyTableLayout(oData.variants[sFallbackKey].layout, oTable);
                } else {
                    oVM.setSelectedKey(oVM.getStandardVariantKey());
                    this._resetToStandardTableLayout();
                }
                this._updateRowHeight();
            }

            sap.m.MessageToast.show("Gestione layout aggiornata.");
        },
        //end varianti

        onValueHelpSocieta: function () {
            sap.ui.require([
                "com/zeim/fatturazionepassiva/controller/helpers/ValueHelpHandler"
            ], function (VH) {
                VH.openValueHelp(
                    this,
                    "com.zeim.fatturazionepassiva.view.fragments.ValueHelpDialogFilterbarSocieta",
                    "Societa",
                    "/ZR_EIM_COMPANY",
                    {
                        key: "CompanyCode",
                        desc: "CompanyName",
                        keyProp: "CompanyCode",
                        maxKeyLength: 10, // regola: oltre 10 char non filtrare su Customer
                        filterProps: ["Customer", "OrganizationBPName1", "CityName"],
                        columns: [
                            { label: "Cliente", path: "Customer" },
                            { label: "Descrizione", path: "OrganizationBPName1" },
                            { label: "Città", path: "CityName" }
                        ],
                        multiInputId: "multiInput"
                    }
                );
            }.bind(this));
        },
        onValueHelpFornitore: function () {
            sap.ui.require(["com/zeim/fatturazionepassiva/controller/helpers/ValueHelpHandler"], function (VH) {

                VH.openValueHelp(
                    this,
                    "com.zeim.fatturazionepassiva.view.fragments.ValueHelpDialogFilterbarFornitore",
                    "Fornitore",
                    "/zeim_search_supplier_data",
                    {
                        vhId: "HOME_FORN",
                        key: "Supplier",
                        desc: "SupplierName",
                        keyProp: "Supplier",
                        filterProps: ["Supplier", "SupplierName", "Country"],
                        columns: [
                            { label: "Fornitore", path: "Supplier" },
                            { label: "Nome Fornitore", path: "SupplierName" },
                            { label: "Paese", path: "Country" }
                        ],
                        targetModelName: "homeFilters",
                        tokensPath: "/SupplierTokens",
                        multiInputId: "multiInputFornitore",
                    }
                );

            }.bind(this));
        },

        onValueHelpNomeFornitore: function () {
            sap.ui.require(["com/zeim/fatturazionepassiva/controller/helpers/ValueHelpHandler"], function (VH) {

                VH.openValueHelp(
                    this,
                    "com.zeim.fatturazionepassiva.view.fragments.ValueHelpDialogFilterbarFornitore",
                    "Fornitore",
                    "/zeim_search_supplier_data",
                    {
                        vhId: "HOME_FORN",
                        key: "SupplierName",
                        desc: "SupplierName",
                        keyProp: "Supplier",
                        filterProps: ["Supplier", "SupplierName", "Country"],
                        columns: [
                            { label: "Fornitore", path: "Supplier" },
                            { label: "Nome Fornitore", path: "SupplierName" },
                            { label: "Paese", path: "Country" }
                        ],
                        targetModelName: "homeFilters",
                        tokensPath: "/NomeFornitoreTokens",
                        multiInputId: "multiInputNomeFornitore",
                    }
                );

            }.bind(this));
        },
        onValueHelpTipoDocAde: function () {
            sap.ui.require([
                "com/zeim/fatturazionepassiva/controller/helpers/ValueHelpHandler"
            ], function (VH) {
                VH.openValueHelp(
                    this,
                    "com.zeim.fatturazionepassiva.view.fragments.ValueHelpDialogFilterbarTipoDocAde",
                    "TipoDocAde",
                    "/ZC_EIM_BLADE",
                    {
                        key: "BlartAde",
                        desc: "Descrizione",
                        keyProp: "BlartAde",
                        maxKeyLength: 10,
                        filterProps: ["BlartAde", "Descrizione"],
                        columns: [
                            { label: "Tipo Doc. AdE", path: "BlartAde" },
                            { label: "Descrizione", path: "Descrizione" }
                        ],
                        multiInputId: "multiInputTipoDocAdE"
                    }
                );
            }.bind(this));
        },
    });
});
