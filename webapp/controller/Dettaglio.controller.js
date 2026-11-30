sap.ui.define([
    "./BaseController",
    "sap/m/MessageToast",
    "../model/API",
    'sap/ui/model/Filter',
    "../model/formatter",
    "../model/mockData"

], function (BaseController, MessageToast, API, Filter, formatter, mockData) {
    "use strict";

    return BaseController.extend("com.zeim.fatturazionepassiva.controller.Dettaglio", {
        formatter: formatter,
        onInit: function () {
            this.oRouter = sap.ui.core.UIComponent.getRouterFor(this);

            const oVM = new sap.ui.model.json.JSONModel({
                ui: { mode: "edit" } // default
            });
            this.getView().setModel(oVM, "viewModel");

            this.oRouter.getRoute("Dettaglio").attachPatternMatched(this._onObjectMatchedEdit, this);
            this.oRouter.getRoute("DettaglioDisplay").attachPatternMatched(this._onObjectMatchedDisplay, this);
        },

        _onObjectMatchedEdit: function (oEvent) {
            this.getView().getModel("viewModel").setProperty("/ui/mode", "edit");
            this.getView().getModel("viewModel").setProperty("/showSupplierInfo", true);

            this._handleRoute(oEvent);
        },

        _onObjectMatchedDisplay: function (oEvent) {
            this.getView().getModel("viewModel").setProperty("/ui/mode", "display");
            this.getView().getModel("viewModel").setProperty("/showSupplierInfo", false);
            this._handleRoute(oEvent);
        },

        _handleRoute: async function (oEvent) {
            const { invoiceId: sInvoiceId, supplierCode = '' } = oEvent.getParameter("arguments");
            const model = this.getOwnerComponent().getModel("mainService");
            let supplier = {}
            try {
                this.getView().setBusyIndicatorDelay(0);
                this.getView().setBusy(true)
                var entity = "/zeim_lista_fatture_passive";
                let filterArray = [
                    new Filter("Id", "EQ", sInvoiceId),
                ]

                const data = await API._getData({
                    model, entity, filterArray
                })
                const row = data?.results?.[0];

                if (supplierCode) {
                    const { PartitaIVAcee = "", CodiceFiscale = "", CompanyCode = "" } = row || {}
                    const entity = `/zeim_get_supplier_codeSet(CompanyCode='${CompanyCode}',PartitaIVA='${PartitaIVAcee}',CodiceFiscale='${CodiceFiscale}',SupplierCode='${supplierCode}')`;
                    supplier = await API._getData({
                        model, entity
                    })
                    row.SelectedSupplierCode = supplier.SupplierCode;
                    row.SupplierName = supplier.SupplierName;

                }

                this.getView().setModel(new sap.ui.model.json.JSONModel({ SelectedInvoice: data?.results?.[0], SupplierInfo: supplier }));
                this.getView().bindElement({ path: "/SelectedInvoice" });


                await this._loadDettaglioFattura(sInvoiceId);
                this._updateTotal();
            } catch (e) {
            } finally {
                this.getView().setBusy(false)
            }

        },

        _loadDettaglioFattura: function (sFileName) {
            if (!sFileName) {
                MessageToast.show("FileName fattura mancante");
                return;
            }

            const oODataModel = this.getOwnerComponent().getModel("mainService");

            const sPath = oODataModel.createKey("/ZEIM_DettaglioFattura", {
                FileName: sFileName
            });

            return new Promise((resolve, reject) => {
                oODataModel.read(sPath, {
                    success: (oData) => {
                        this._bindFatturaData(oData.Data);
                        resolve(oData);
                    },
                    error: (oError) => {
                        MessageToast.show("Errore nel caricamento del dettaglio fattura");
                        reject(oError);
                    }
                });
            });
        },

        _bindFatturaData: function (sData) {
            let oFattura;

            try {
                oFattura = JSON.parse(sData);
            } catch (e) {
                MessageToast.show("Formato fattura non valido");
                return;
            }

            // === NORMALIZZAZIONE DETTAGLIO LINEE ===
            const oBody = oFattura.FatturaElettronicaBody;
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

            this._mapOrdineAcquisto(oFattura);
            const oJsonModel = new sap.ui.model.json.JSONModel(oFattura);
            this.getView().setModel(oJsonModel, "fattura");
            console.log('Modello:', oJsonModel);
        },

        //gestione oDa come DDT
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
                        // x['odaPosOda']
                    } else {
                        const oDaForLine = oDaInfo.find(y => y.RiferimentoNumeroLinea == x.NumeroLinea)
                        x['odaIdDocumento'] = oDaForLine?.IdDocumento || ''
                        x['odaDataDoc'] = oDaForLine?.Data || ''
                        // x['odaPosOda']
                    }
                })
            }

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
                        targetModelName: "assignSAPDocument",
                        tokensPath: "/filter/Supplier",
                        multiInputId: "filterSupplier",
                    }, false
                );

            }.bind(this));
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

        onBackToHome: function () {

            sap.ui.getCore().getEventBus().publish("fatture", "clearSelection");

            const oHistory = sap.ui.core.routing.History.getInstance();
            const sPreviousHash = oHistory.getPreviousHash();

            if (sPreviousHash !== undefined) {
                window.history.go(-1);
            } else {
                this.oRouter.navTo("RouteHome", {}, true);
            }
        },
        navToOrdineAcquisto: async function (oEvent) {
            const objSelected = oEvent.getSource().getBindingContext().getObject()
            const infoFattura = this.getView().getModel("fattura").getData()
            const Supplier = infoFattura?.FatturaElettronicaHeader?.CedentePrestatore?.DatiAnagrafici?.IdFiscaleIVA?.IdCodice || ''
            const CompanyCode = infoFattura?.FatturaElettronicaHeader?.CessionarioCommittente?.DatiAnagrafici?.IdFiscaleIVA?.IdCodice || ''
            const PO = infoFattura?.FatturaElettronicaBody?.DatiGenerali?.DatiOrdineAcquisto?.IdDocumento || ''


            const oCrossAppNav = await sap.ushell.Container.getServiceAsync("CrossApplicationNavigation");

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
        onOpenDialogAssignSAPDocument: async function (oEvent) {
            const objSelectedFattura = oEvent.getSource().getBindingContext("fattura").getObject()
            const objSelected = oEvent.getSource().getBindingContext().getObject()

            if (!this._assegnaDocumentiSAP) {
                this._assegnaDocumentiSAP = await this.loadFragment({
                    name: "com.zeim.fatturazionepassiva.view.fragments.dialogAssegnaDocumentiSAP"
                });
                this.getView().addDependent(this._assegnaDocumentiSAP);
            }
            //API CALL
            try {
                this.getView().setBusyIndicatorDelay(0)
                this.getView().setBusy(true)
                const { CompanyCode: Company, SelectedSupplierCode: Supplier } = objSelected
                const { NumeroDDT: DdtNumber, DataDDT: DdtDate, odaIdDocumento: PurchOrd } = objSelectedFattura
                var oDate = (DdtDate instanceof Date) ? DdtDate : new Date(DdtDate);


                const params = {
                    Company,
                    Supplier,
                    DdtNumber,
                    DdtDate: DdtDate
                        ? `${oDate.getFullYear()}${oDate.getMonth()}${oDate.getDate()}`
                        : '',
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
            this._assegnaDocumentiSAP.close();
        },
        onCreaFatturaDaSAP: async function (oEvent) {
            const { Id = '', SelectedSupplierCode = '' } = this.getView().getModel().getProperty("/SelectedInvoice")
            const oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            const objNav = { invoiceId: Id }
            if (SelectedSupplierCode) {
                Object.assign(objNav, { supplierCode: SelectedSupplierCode })
            }
            oRouter.navTo("OrdineAcquistoDettaglio", objNav);
        },
        onSaveAssignSapDocument: async function () {
            const response = await this.openConfirmDialog("Sei sicuro di voler salvare?")
            if (response == 'OK') {
                //TODO
                this.onCloseUploadDialog()
                sap.m.MessageToast.show("Salvataggio avvenuto con successo")
            }
        },



        getLista_movimenti_ordine: async function (params) {
            const oDataCall = await this._loadMovimenti(params)
            let aSupplier = [];
            if (params?.Supplier) {
                const text = await this._getSupplierName(params.Supplier).catch(() => "");
                aSupplier = [{ key: params.Supplier, text: text }];
            }

            const oData = {
                info: oDataCall,
                filter: {
                    Supplier: aSupplier,
                    Company: params?.Company || '',
                    PurchOrd: params?.PurchOrd || '',
                    DdtNumber: params?.DdtNumber || '',
                    DdtDate: params?.DdtDate || ''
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
        onFilterBarSearch: async function () {
            try {
                this._assegnaDocumentiSAP.setBusyIndicatorDelay(0)
                this._assegnaDocumentiSAP.setBusy(true)

                const oModel = this.getView().getModel("assignSAPDocument");
                const filter = oModel.getProperty("/filter");

                const multiInputSupplier = this.byId("filterSupplier");
                const aTokens = multiInputSupplier ? multiInputSupplier.getTokens() : [];
                const sSupplier = aTokens.length ? aTokens[0].getKey() : '';

                const param = { ...filter, Supplier: sSupplier };
                await this.getLista_movimenti_ordine(param);
            } catch (err) {
                const messageError = "Errore nel recupero delle informazioni"
                sap.m.MessageBox.error(messageError)
            } finally {
                this._assegnaDocumentiSAP.setBusy(false)
            }

        },

        _getSupplierName: function (sSupplier) {
            const oModel = this.getOwnerComponent().getModel("mainService");

            const sPath = oModel.createKey("/zeim_search_supplier_data", {
                Supplier: sSupplier
            });

            return new Promise((resolve, reject) => {
                oModel.read(sPath, {
                    success: (oData) => { resolve(oData.SupplierName) },
                    error: reject
                });
            });
        }
    });
});
