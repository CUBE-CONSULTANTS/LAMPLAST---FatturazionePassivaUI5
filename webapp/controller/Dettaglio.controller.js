sap.ui.define([
    "./BaseController",
    "sap/m/MessageToast",
    "../model/API",
    'sap/ui/model/Filter',
    "../model/formatter",
    "../model/createStructure",
    "sap/m/MessageBox",

], (BaseController, MessageToast, API, Filter, formatter, createStructure, MessageBox) => {
    "use strict";

    return BaseController.extend("com.zeim.fatturazionepassiva.controller.Dettaglio", {
        formatter: formatter,
        onInit() {
            const oVM = new sap.ui.model.json.JSONModel({
                ui: { mode: "edit" } // default
            });
            this.getView().setModel(oVM, "viewModel");

            this.getOwnerComponent().getRouter().getRoute("DettaglioDisplay")
                .attachPatternMatched(this._onRouteMatchedDisplayDetail, this);

            this.getOwnerComponent().getRouter().getRoute("Dettaglio")
                .attachPatternMatched(this._onRouteMatchedEditDetail, this);

        },
        _onRouteMatchedEditDetail: function (oEvent) {
            this.getView().getModel("viewModel").setProperty("/ui/mode", "edit");
            this.getView().getModel("viewModel").setProperty("/showSupplierInfo", true);
            this._handleRoute(oEvent);

        },
        _onRouteMatchedDisplayDetail: function (oEvent) {
            this.getView().getModel("viewModel").setProperty("/ui/mode", "display");
            this.getView().getModel("viewModel").setProperty("/showSupplierInfo", false);
            this._handleRoute(oEvent);
        },
        _handleRoute: async function (oEvent) {
            const { invoiceId: sInvoiceId, supplierCode = '' } = oEvent.getParameter("arguments");
            const model = this.getOwnerComponent().getModel("mainService");

            let supplier = {};
            let headerInfo = null;
            let rows = [];

            try {
                this.getView().setBusyIndicatorDelay(0);
                this.getView().setBusy(true);
                try {
                    const data = await API._getData({
                        model,
                        entity: '/zeim_lista_fatture_passive',
                        filterArray: [new Filter("Id", "EQ", sInvoiceId)]
                    });

                    headerInfo = data?.results?.[0];

                    if (!headerInfo) {
                        throw new Error(`Fattura ${sInvoiceId} non trovata`);
                    }
                } catch (error) {
                    console.error("Errore caricamento header fattura:", error);
                    sap.m.MessageToast.show("Errore nel caricamento della fattura");
                    return;
                }
                if (supplierCode) {
                    try {
                        const {
                            PartitaIVAcee = "",
                            CodiceFiscale = "",
                            CompanyCode = ""
                        } = headerInfo;
                        const entity = model.createKey("/zeim_get_supplier_codeSet", {
                            CompanyCode: CompanyCode,
                            PartitaIVA: PartitaIVAcee,
                            CodiceFiscale: CodiceFiscale,
                            SupplierCode: supplierCode
                        })
                        supplier = await API._getData({ model, entity });
                        headerInfo.SelectedSupplierCode = supplier.SupplierCode;
                        headerInfo.SupplierName = supplier.SupplierName;
                    } catch (error) {
                        console.error("Errore caricamento dati fornitore:", error);
                        sap.m.MessageToast.show(
                            "Non è stato possibile caricare i dati del fornitore"
                        );
                    }
                }
                try {
                    rows = await this._loadDettaglioFattura(sInvoiceId, headerInfo);
                } catch (error) {
                    console.error("Errore caricamento righe fattura:", error);
                    sap.m.MessageToast.show(
                        "Non è stato possibile caricare il dettaglio della fattura"
                    );
                }

                this.getView().setModel(new sap.ui.model.json.JSONModel({
                    SelectedInvoice: headerInfo,
                    SupplierInfo: supplier,
                    rows: rows || []
                }));

                this.getView().bindElement({ path: "/SelectedInvoice" });
            } catch (error) {
                console.error("Errore imprevisto:", error);
                sap.m.MessageToast.show("Errore nel caricamento della fattura");
            } finally {
                this.getView().setBusy(false);
            }
        },
        _updateTotal: function () {
            const oModel = this.getView().getModel();
            const oInvoice = oModel.getProperty("/SelectedInvoice") || {};

            const aItems = this._getInvoiceLines(oInvoice);

            const fTotale = aItems.length
                ? aItems.reduce((sum, item) => {
                    const val = parseFloat((item?.Totale ?? "0").toString().replace(",", ".")) || 0;
                    return sum + val;
                }, 0)
                : (parseFloat((oInvoice?.Totale ?? "0").toString().replace(",", ".")) || 0);

            oModel.setProperty("/SelectedInvoice/totalSum", fTotale);
        },

        _getInvoiceLines: function (oInvoice) {
            const v =
                oInvoice.items ||
                oInvoice.Items ||
                oInvoice.DettaglioLinee ||
                oInvoice.Lines ||
                oInvoice.Righe;

            if (!v) return [];
            return Array.isArray(v) ? v : [v];
        },

        // rows
        _loadDettaglioFattura: async function (sFileName, headerInfo) {
            const oModel = this.getOwnerComponent().getModel("mainService");
            if (!sFileName) {
                MessageToast.show("FileName fattura mancante");
                return { fattura: {}, rows: [] };
            }
            const data = await API._getData({
                model: oModel, entity: oModel.createKey("/ZEIM_DettaglioFattura", {
                    FileName: sFileName
                })
            })
            // const data =
            // {
            //     "Data": JSON.stringify({
            //         "FatturaElettronicaBody": {
            //             "DatiGenerali": {
            //                 "DatiGeneraliDocumento": {
            //                     "TipoDocumento": "TD01",
            //                     "Divisa": "EUR",
            //                     "Data": "2026-12-01",
            //                     "Numero": "123/2026",
            //                     "ImportoTotaleDocumento": 1830.00
            //                 },
            //                 "DatiOrdineAcquisto": [
            //                     {
            //                         "RiferimentoNumeroLinea": ["1", "2"],
            //                         "IdDocumento": "4500000116",
            //                         "Data": "2026-11-15",
            //                         "NumItem": "10"
            //                     },
            //                     {
            //                         "RiferimentoNumeroLinea": "3",
            //                         "IdDocumento": "4500012346",
            //                         "Data": "2026-11-20",
            //                         "NumItem": "20"
            //                     }
            //                 ],
            //                 "DatiDDT": [
            //                     {
            //                         "NumeroDDT": "DDT-001",
            //                         "DataDDT": "2026-11-25",
            //                         "RiferimentoNumeroLinea": ["1", "2"]
            //                     },
            //                     {
            //                         "NumeroDDT": "DDT-002",
            //                         "DataDDT": "2026-11-28",
            //                         "RiferimentoNumeroLinea": "3"
            //                     }
            //                 ]
            //             },
            //             "DatiBeniServizi": {
            //                 "DettaglioLinee": [
            //                     {
            //                         "NumeroLinea": 1,
            //                         "CodiceArticolo": {
            //                             "CodiceTipo": "SKU",
            //                             "CodiceValore": "ART-001"
            //                         },
            //                         "Descrizione": "Materiale informatico",
            //                         "Quantita": 2,
            //                         "UnitaMisura": "PZ",
            //                         "PrezzoUnitario": 500.00,
            //                         "PrezzoTotale": 1000.00,
            //                         "AliquotaIVA": 22.00
            //                     },
            //                     {
            //                         "NumeroLinea": 2,
            //                         "CodiceArticolo": {
            //                             "CodiceTipo": "SKU",
            //                             "CodiceValore": "ART-002"
            //                         },
            //                         "Descrizione": "Monitor professionale 27 pollici",
            //                         "Quantita": 1,
            //                         "UnitaMisura": "PZ",
            //                         "PrezzoUnitario": 300.00,
            //                         "PrezzoTotale": 300.00,
            //                         "AliquotaIVA": 22.00
            //                     },
            //                     {
            //                         "NumeroLinea": 3,
            //                         "CodiceArticolo": {
            //                             "CodiceTipo": "SKU",
            //                             "CodiceValore": "ART-003"
            //                         },
            //                         "Descrizione": "Servizi di installazione",
            //                         "Quantita": 1,
            //                         "UnitaMisura": "ORA",
            //                         "PrezzoUnitario": 200.00,
            //                         "PrezzoTotale": 200.00,
            //                         "AliquotaIVA": 22.00
            //                     }
            //                 ],
            //                 "DatiRiepilogo": [
            //                     {
            //                         "AliquotaIVA": 22.00,
            //                         "ImponibileImporto": 1500.00,
            //                         "Imposta": 330.00,
            //                         "EsigibilitaIVA": "I"
            //                     }
            //                 ]
            //             }
            //         }
            //     })
            // }
            return this._bindFatturaData(JSON?.parse(data?.Data) || {}, headerInfo);

        },
        _bindFatturaData: async function (sData, headerInfo = {}) {
            const oBody = sData.FatturaElettronicaBody;
            const oBeniServizi = oBody?.DatiBeniServizi;

            const ddt = !oBody?.DatiGenerali?.DatiDDT ? [] : Array.isArray(oBody?.DatiGenerali?.DatiDDT) ? oBody?.DatiGenerali?.DatiDDT : [oBody?.DatiGenerali?.DatiDDT]
            const toArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
            const DdtInfo = toArray(ddt).flatMap((ddt) => {
                const rif = toArray(ddt.RiferimentoNumeroLinea);
                if (rif.length === 0) {
                    return [{ ...ddt, RiferimentoNumeroLinea: null }];
                }
                return rif.map((n) => ({ ...ddt, RiferimentoNumeroLinea: Number(n) }));
            });

            if (oBeniServizi?.DettaglioLinee) {
                oBeniServizi.DettaglioLinee = Array.isArray(oBeniServizi.DettaglioLinee)
                    ? oBeniServizi.DettaglioLinee
                    : [oBeniServizi.DettaglioLinee];

                oBeniServizi?.DettaglioLinee.forEach(x => {
                    x['OdaSap'] = ''
                    if (DdtInfo.length == 1 && !DdtInfo[0].hasOwnProperty("RiferimentoNumeroLinea")) {
                        x['NumeroDDT'] = DdtInfo[0].NumeroDDT
                        x['DataDDT'] = DdtInfo[0].DataDDT
                    } else {
                        const ddtForLine = DdtInfo.find(y => y.RiferimentoNumeroLinea == x.NumeroLinea)
                        x['NumeroDDT'] = ddtForLine?.NumeroDDT || ''
                        x['DataDDT'] = ddtForLine?.DataDDT || ''
                    }
                })

            }

            this._mapOrdineAcquisto(sData);
            // const rows = toArray(oBeniServizi?.DettaglioLinee).map(x => ({
            //     ...x,
            //     // ...this._emptySapFields(),
            //     CompanyCode: headerInfo.CompanyCode || '',
            //     SupplierCode: headerInfo.SelectedSupplierCode || headerInfo.SupplierCode || '',
            //     PurchOrd: x.odaIdDocumento || '',
            //     NumeroDDT: x.NumeroDDT || '',
            //     DataDDT: x.DataDDT,
            // }));
            const model = this.getOwnerComponent().getModel("mainService");

            const rows = await Promise.all(toArray(oBeniServizi?.DettaglioLinee).map(async (x) => {

                let getInfoPO = null
                if (!!x.odaIdDocumento) {
                    try {
                        getInfoPO = await API._getData({
                            model,
                            entity: model.createKey("/ZEIM_SEARCH_PO_NUMBER", {
                                PurchaseOrder: x.odaIdDocumento.trim()
                            })
                        });
                    } catch (error) {
                        console.error(error)
                    }
                }

                // debugger
                return {
                    ...x,
                    // ...this._emptySapFields(),
                    CompanyCode: headerInfo.CompanyCode || '',
                    SupplierCode: headerInfo.SelectedSupplierCode || headerInfo.SupplierCode || '',
                    PurchOrd: x.odaIdDocumento || '',
                    NumeroDDT: x.NumeroDDT || '',
                    DataDDT: x.DataDDT,
                    PurchaseOrder: getInfoPO?.PurchaseOrder || ''
                }
            }))
            return rows;
        },
        _mapOrdineAcquisto: function (oFattura) {
            const oBody = oFattura.FatturaElettronicaBody
            const oBeniServizi = oBody?.DatiBeniServizi

            const oDa = !oBody?.DatiGenerali?.DatiOrdineAcquisto
                ? []
                : Array.isArray(oBody?.DatiGenerali?.DatiOrdineAcquisto)
                    ? oBody?.DatiGenerali?.DatiOrdineAcquisto
                    : [oBody?.DatiGenerali?.DatiOrdineAcquisto]
            const toArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);


            const oDaInfo = toArray(oDa).flatMap((oDa) => {
                const rif = toArray(oDa.RiferimentoNumeroLinea);
                if (rif.length === 0) {
                    return [{ ...oDa }];
                }
                return rif.map((n) => ({ ...oDa, RiferimentoNumeroLinea: Number(n) }));
            });
            if (oBeniServizi?.DettaglioLinee) {
                oBeniServizi.DettaglioLinee = Array.isArray(oBeniServizi.DettaglioLinee)
                    ? oBeniServizi.DettaglioLinee
                    : [oBeniServizi.DettaglioLinee];

                oBeniServizi?.DettaglioLinee.forEach(x => {
                    if (oDaInfo.length == 1 && !oDaInfo[0].hasOwnProperty("RiferimentoNumeroLinea")) {
                        x['odaIdDocumento'] = oDaInfo?.[0]?.IdDocumento || ''
                        x['odaDataDoc'] = oDaInfo?.[0]?.Data || ''
                    } else {
                        const oDaForLine = oDaInfo.find(y => y.RiferimentoNumeroLinea == x.NumeroLinea)
                        x['odaIdDocumento'] = oDaForLine?.IdDocumento || ''
                        x['odaDataDoc'] = oDaForLine?.Data || ''
                    }
                })
            }
        },

        navToOrdineAcquisto: async function (oEvent) {
            const oCrossAppNav = await sap.ushell.Container.getServiceAsync("CrossApplicationNavigation");
            const { odaIdDocumento: PO, CompanyCode, SupplierCode: Supplier } = oEvent.getSource().getBindingContext().getObject()
            const sHash = oCrossAppNav.hrefForExternal({
                target: {
                    semanticObject: "PurchaseOrder",
                    action: "manage"
                },
                params: {
                    Supplier,
                    CompanyCode,
                }

            });
            const sEntityPath =
                `/C_PurchaseOrderTP(PurchaseOrder='${PO}',DraftUUID=guid'00000000-0000-0000-0000-000000000000',IsActiveEntity=true)`;

            const sFullUrl = window.location.origin + "/ui" + sHash + "&sap-app-origin-hint=&" + sEntityPath;
            window.open(sFullUrl, "_blank");
        },
        //open dialog assegna documenti
        onOpenDialogAssignSAPDocument: async function (oEvent) {
            const objSelectedFattura = oEvent.getSource().getBindingContext().getObject()
            const objSelected = oEvent.getSource().getBindingContext().getObject()
            const pathSelected = oEvent.getSource().getBindingContext().getPath()
            this._sSelectedRowPath = pathSelected;

            if (!this._assegnaDocumentiSAP) {
                this._assegnaDocumentiSAP = await this.loadFragment({
                    name: "com.zeim.fatturazionepassiva.view.fragments.dialogAssegnaDocumentiSAP"
                });
                const oInput = this.byId("filterSupplier");
                oInput.addEventDelegate({
                    onAfterRendering: function () {
                        oInput.$("inner").attr("readonly", "readonly");
                    }
                });
                this.getView().addDependent(this._assegnaDocumentiSAP);
            }
            try {
                this.getView().setBusyIndicatorDelay(0)
                this.getView().setBusy(true)
                const { CompanyCode: Company, SupplierCode: Supplier, NumeroDDT: DdtNumber, DataDDT: DdtDate, PurchOrd } = objSelected

                const params = {
                    Company,
                    Supplier,
                    DdtNumber,
                    DdtDate: formatter._formatDdtDate(DdtDate),
                    PurchOrd: PurchOrd || ''
                }
                await this.getLista_movimenti_ordine(params, objSelectedFattura, objSelected)
                this._assegnaDocumentiSAP.open();

            } catch (error) {
                const messageError = "Errore nel recupero delle informazioni"
                sap.m.MessageBox.error(messageError)
            } finally {
                this.getView().setBusy(false)

            }

        },
        onCloseUploadDialog: function () {
            if (this._assegnaDocumentiSAP) {
                this._assegnaDocumentiSAP.close();
                this._assegnaDocumentiSAP.destroy();
                this._assegnaDocumentiSAP = null;
            }
        },
        getLista_movimenti_ordine: async function (params) {
            const oDataCall = await this._loadMovimenti(params)
            let aSupplier = [];
            if (params?.Supplier) {
                const text = await this._getSupplierName(params.Supplier).catch(() => "");
                aSupplier = [{ key: params.Supplier, text: text }];
            }
            const sDdtDate = params?.DdtDate || '';
            const oDdtDate = sDdtDate
                ? new Date(+sDdtDate.slice(0, 4), +sDdtDate.slice(4, 6) - 1, +sDdtDate.slice(6, 8))
                : null;

            const oData = {
                info: oDataCall,
                filter: {
                    Supplier: aSupplier,
                    Company: params?.Company || '',
                    PurchOrd: params?.PurchOrd || '',
                    DdtNumber: params?.DdtNumber || '',
                    DdtDate: oDdtDate || ''
                }
            };
            const oModel = this.getView().getModel("assignSAPDocument");
            if (!oModel) {
                this.getView().setModel(new sap.ui.model.json.JSONModel(oData), "assignSAPDocument");
            } else {
                oModel.setData(oData);
            }
            this._syncSupplierToken();
        },

        _loadMovimenti: async function (params) {
            const model = this.getOwnerComponent().getModel("mainService");
            const path = model.createKey("ZEIM_LISTA_MOVIMENTI_ORDINE", params);
            const oDataCall = await API._getData({ model, entity: `/${path}/Set` });
            return oDataCall
        },
        _syncSupplierToken: function () {
            const oMI = this.byId("filterSupplier");
            if (!oMI) { return; }
            const aSupplier = this.getView().getModel("assignSAPDocument").getProperty("/filter/Supplier") || [];
            oMI.destroyTokens();
            aSupplier.forEach(function (s) {
                oMI.addToken(new sap.m.Token({ key: s.key, text: s.text }));
            });
        },

        onSupplierTokenUpdate: function (oEvent) {
            if (oEvent.getParameter("type") === "removed") {
                this.getView().getModel("assignSAPDocument").setProperty("/filter/Supplier", []);
            }
        },
        //filterbar
        onFilterBarSearch: async function () {
            try {
                this._assegnaDocumentiSAP.setBusyIndicatorDelay(0)
                this._assegnaDocumentiSAP.setBusy(true)

                const oModel = this.getView().getModel("assignSAPDocument");
                const filter = oModel.getProperty("/filter");

                const multiInputSupplier = this.byId("filterSupplier");
                const aTokens = multiInputSupplier ? multiInputSupplier.getTokens() : [];
                const sSupplier = aTokens.length ? aTokens[0].getKey() : '';

                const param = { ...filter, Supplier: sSupplier, DdtDate: formatter._formatDdtDate(filter.DdtDate) };
                await this.getLista_movimenti_ordine(param);
            } catch (err) {
                const messageError = "Errore nel recupero delle informazioni"
                sap.m.MessageBox.error(messageError)
            } finally {
                this._assegnaDocumentiSAP.setBusy(false)
            }
        },
        onFilterBarClear: function () {
            this.getView().getModel("assignSAPDocument").setProperty("/filter", {
                Supplier: '',
                Company: '',
                PurchOrd: '',
                DdtNumber: '',
                DdtDate: ''
            })
        },
        //valuehelp dialog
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
                        targetModelName: "assignSAPDocument",
                        tokensPath: "/filter/Supplier",
                        multiInputId: "filterSupplier",
                    }, false
                );

            }.bind(this));
        },
        onSaveAssignSapDocument: async function (oEvent) {
            const table = oEvent.getSource().getParent().findAggregatedObjects(true, function (oControl) {
                return oControl.isA("sap.m.Table");
            })[0];
            let itemSelected = table && table.getSelectedItem(),
                objItemSeleced = itemSelected && itemSelected.getBindingContext("assignSAPDocument").getObject()

            const response = await this.openConfirmDialog("Sei sicuro di voler salvare?")
            if (response == 'OK') {
                //TODO
                const path = this._sSelectedRowPath
                const old = this.getView().getModel().getProperty(path)
                const nuovaRow = { ...old, ...objItemSeleced }
                this.getView().getModel().setProperty(path, nuovaRow)
                this.onCloseUploadDialog()
                this.getView().getModel().updateBindings()
                sap.m.MessageToast.show("Salvataggio avvenuto con successo")
            }
        },
        //nav to create fattura sap
        onCreaFatturaDaSAP: async function (oEvent) {
            const { Id = '', SelectedSupplierCode = '' } = this.getView().getModel().getProperty("/SelectedInvoice")
            const oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            const objNav = { invoiceId: Id }
            if (SelectedSupplierCode) {
                Object.assign(objNav, { supplierCode: SelectedSupplierCode })
            }
            oRouter.navTo("OrdineAcquistoDettaglio", objNav);
        },
        //create invoice by xml
        onCreaByXML: async function (oEvent) {
            this.openDialogRegisterData()

        },
        //apertura dialog dati registrazione
        openDialogRegisterData: async function (sDocumentDate) {
            if (!this._oDlgDati) {
                this._oDlgDati = await this.loadFragment({
                    name: "com.zeim.fatturazionepassiva.view.fragments.DatiRegistrazione"
                });
                this._oDlgDati.setEscapeHandler(() => this.onAnnullaRegistrazione());
            }

            const oggi = new Date();
            const minDate = sDocumentDate?.DataFattura ? new Date(sDocumentDate?.DataFattura) : null;
            if (minDate) {
                minDate.setHours(0, 0, 0, 0);
            }

            this._oDlgDati.setModel(new sap.ui.model.json.JSONModel({
                minDate: minDate,
                maxDate: oggi,
                PostingDate: oggi,
                DocumentType: "",
                TaxCode: "",
                state: { PostingDate: "None", DocumentType: "None", TaxCode: "None" },
                stateText: { PostingDate: "", DocumentType: "", TaxCode: "" }
            }), "dlg");

            return new Promise((resolve) => {
                this._bindDocumentTypes()
                this._resolveDati = resolve;
                this._oDlgDati.open();
            });
        },
        onDialogConferma: async function () {
            if (!this._validateDatiRegistrazione()) {
                MessageBox.error("Compilare tutti i campi obbligatori");
                return;
            }
            const response = await this.openConfirmDialog("Sei sicuro di voler salvare?")
            const model = this.getOwnerComponent().getModel("mainService");
            const { SelectedInvoice: headerInfo = {}, SupplierInfo: supplierInfo = {}, row: rows = [] } = this.getView().getModel().getProperty("/")
            const datiRegistrazione = this._oDlgDati.getModel("dlg").getProperty("/");
            const { headerInfo: header, rows: row } = createStructure._insertRegistrationDataIntoStructure(headerInfo, rows, datiRegistrazione)

            if (response == 'OK') {
                //chiusura dialog dati registrazione 
                this.closeRegisterDialog()
                //
                try {
                    this.getView().setBusyIndicatorDelay(0);
                    this.getView().setBusy(true)

                    const payload = createStructure.getInvoiceData(header, supplierInfo, row, true)
                    await API._setData({ model, entity: '/ZEIM_CAP_SUPPLIERINVOICE_H', body: payload })
                    MessageBox.information("Fattura creata con successo", {
                        actions: [MessageBox.Action.OK],
                        onClose: () => {
                            this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
                                numDoc: header?.NumeroFattura || '',
                                selectedTab: "Parked"
                            }), "homeFilter")
                            const oRouter = this.getOwnerComponent().getRouter();
                            oRouter.navTo("RouteHome");
                        }
                    });
                } catch (error) {
                    const errorText = JSON.parse(error?.responseText)?.error?.message?.value || "Errore nella creazione della fattura"
                    sap.m.MessageBox.error(errorText)
                    console.error(errorText)
                } finally {
                    this.getView().setBusy(false)

                }
            }
        },
        // Controllo campi obbligatori della dialog Dati registrazione
        _validateDatiRegistrazione: function () {
            const oModel = this._oDlgDati.getModel("dlg");
            const oDati = oModel.getData();

            const oChecks = {
                PostingDate: {
                    ok: !!oDati.PostingDate,
                    text: "Inserire una data compresa tra la data fattura e oggi"
                },
                DocumentType: { ok: !!oDati.DocumentType, text: "Il tipo documento è obbligatorio" },
                TaxCode: { ok: !!oDati.TaxCode, text: "Il codice IVA è obbligatorio" }
            };

            let bValid = true;
            Object.entries(oChecks).forEach(([sKey, { ok, text }]) => {
                oModel.setProperty(`/state/${sKey}`, ok ? "None" : "Error");
                oModel.setProperty(`/stateText/${sKey}`, ok ? "" : text);
                if (!ok) { bValid = false; }
            });

            return bValid;
        },
    });
});