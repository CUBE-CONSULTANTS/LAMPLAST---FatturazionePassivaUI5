sap.ui.define([
    "./BaseController",
    "sap/m/MessageToast",
    "../model/API",
    "sap/ui/model/Filter",
    "../model/formatter",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/routing/History",
    "../model/createStructure",
    "sap/m/MessageBox",
    "sap/ui/comp/valuehelpdialog/ValueHelpDialog",
    "sap/ui/comp/filterbar/FilterBar",
    "sap/ui/comp/filterbar/FilterGroupItem",
    "sap/m/SearchField",
    "sap/ui/model/FilterOperator"

], function (BaseController, MessageToast, API, Filter, formatter, JSONModel, History, createStructure, MessageBox, ValueHelpDialog, FilterBar, FilterGroupItem, SearchField, FilterOperator) {
    "use strict";

    return BaseController.extend("com.zeim.fatturazionepassiva.controller.OrdineAcquistoDettaglio", {
        formatter: formatter,

        onInit: function () {
            this.oRouter = sap.ui.core.UIComponent.getRouterFor(this);
            this.oRouter.getRoute("OrdineAcquistoDettaglio").attachPatternMatched(this._onObjectMatched, this);
        },

        _onObjectMatched: async function (oEvent) {
            await this._handleRoute(oEvent)
            this.onOpenDialogForAdd()
        },
        _handleRoute: async function (oEvent) {
            const { invoiceId: sInvoiceId, supplierCode = '' } = oEvent.getParameter("arguments");
            const model = this.getOwnerComponent().getModel("mainService");
            let supplier = {}
            try {
                this.getView().setBusyIndicatorDelay(0);
                this.getView().setBusy(true)
                const data = await API._getData({
                    model, entity: "/zeim_lista_fatture_passive", filterArray: [new Filter("Id", "EQ", sInvoiceId)]
                })
                const headerInfo = data?.results?.[0];
                if (supplierCode) {
                    const { PartitaIVAcee = "", CodiceFiscale = "", CompanyCode = "" } = headerInfo || {}
                    const entity = `/zeim_get_supplier_codeSet(CompanyCode='${CompanyCode}',PartitaIVA='${PartitaIVAcee}',CodiceFiscale='${CodiceFiscale}',SupplierCode='${supplierCode}')`;
                    supplier = await API._getData({
                        model, entity
                    })
                    headerInfo.SelectedSupplierCode = supplier.SupplierCode;
                    headerInfo.SupplierName = supplier.SupplierName;

                }
                this.getView().setModel(new sap.ui.model.json.JSONModel({ SelectedInvoice: headerInfo, SupplierInfo: supplier, row: [] }));
                this.getView().bindElement({ path: "/SelectedInvoice" });
            } catch (e) {
                console.error(e)
            } finally {
                this.getView().setBusy(false)
            }
        },
        onOpenDialogForAdd: async function () {
            const { SelectedInvoice: objSelected = {}, SupplierInfo: objSelectedFattura = {} } = this.getView().getModel().getProperty("/")
            if (!this._addRowForCreateInvoice) {
                this._addRowForCreateInvoice = await this.loadFragment({
                    name: "com.zeim.fatturazionepassiva.view.fragments.dialogCreaFattura"
                });
                const oInput = this.byId("SupplierFilter");
                oInput.addEventDelegate({
                    onAfterRendering: function () {
                        oInput.$("inner").attr("readonly", "readonly");
                    }
                });
                this.getView().addDependent(this._addRowForCreateInvoice);
            }
            //API CALL
            try {
                this.getView().setBusyIndicatorDelay(0)
                this.getView().setBusy(true)
                const { CompanyCode: Company, SelectedSupplierCode: Supplier } = objSelected
                const { NumeroDDT: DdtNumber, DataDDT: DdtDate, odaIdDocumento: PurchOrd } = objSelectedFattura


                const params = {
                    Company,
                    Supplier,
                    DdtNumber: DdtNumber || '',
                    DdtDate: formatter._formatDdtDate(DdtDate),
                    PurchOrd: PurchOrd || ''
                }
                await this.getLista_movimenti_ordine(params, objSelectedFattura, objSelected)

                this._addRowForCreateInvoice.open();

            } catch (error) {
                const messageError = "Errore nel recupero delle informazioni"
                sap.m.MessageBox.error(messageError)
            } finally {
                this.getView().setBusy(false)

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
            const oMI = this.byId("SupplierFilter");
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
        onChangeSelectionCreateInvoice: function (oEvent) {
            const objSelected = oEvent.getSource().getSelectedItems().map(x => x.getBindingContext("createInvoice").getObject())
            this.getView().getModel("createInvoice").setProperty("/objSelected", objSelected)
        },
        onDeleteRowDetail: async function (oEvent) {
            const response = await this.openConfirmDialog("Sei sicuro di voler cancellare le righe selezionate?")
            if (response == 'OK') {
                const oTable = this.getView().byId("rowTable");
                const aSelectedIndices = oTable.getSelectedIndices();

                if (aSelectedIndices.length === 0) {
                    sap.m.MessageToast.show("Seleziona almeno una riga");
                    return;
                }

                const oModel = this.getView().getModel();
                const sPath = "/row";
                const aData = oModel.getProperty(sPath) || [];

                const aObjectsToDelete = aSelectedIndices
                    .map((iIndex) => {
                        const oContext = oTable.getContextByIndex(iIndex);
                        return oContext ? oContext.getObject() : null;
                    })
                    .filter(Boolean);

                const aNewData = aData.filter((oItem) => !aObjectsToDelete.includes(oItem));

                oModel.setProperty(sPath, aNewData);
                oTable.clearSelection();
                sap.m.MessageToast.show(aObjectsToDelete.length + " righe eliminate");
            }

        },
        //save dialog
        onSaveAssignSapDocument: async function (oEvent) {
            const table = oEvent.getSource().getParent().findAggregatedObjects(true, function (oControl) {
                return oControl.isA("sap.m.Table");
            })[0];
            let itemsSelected = table && table.getSelectedItems(),
                objectSelected = itemsSelected.map(x => x.getBindingContext("assignSAPDocument").getObject())

            const response = await this.openConfirmDialog("Sei sicuro di voler salvare?")
            if (response == 'OK') {
                this.getView().getModel().setProperty("/row", this.getView().getModel().getProperty("/row").concat(objectSelected))
                this.getView().getModel().updateBindings()
            }
            this.onCloseUploadDialog()
        },

        onCloseUploadDialog: function () {
            if (this._addRowForCreateInvoice) {
                this._addRowForCreateInvoice.close();
                this._addRowForCreateInvoice.destroy();
                this._addRowForCreateInvoice = null;
            }
        },

        //filterbar
        onFilterBarSearch: async function () {
            try {
                this._addRowForCreateInvoice.setBusyIndicatorDelay(0)
                this._addRowForCreateInvoice.setBusy(true)

                const oModel = this.getView().getModel("assignSAPDocument");
                const filter = oModel.getProperty("/filter");

                const multiInputSupplier = this.byId("SupplierFilter");
                const aTokens = multiInputSupplier ? multiInputSupplier.getTokens() : [];
                const sSupplier = aTokens.length ? aTokens[0].getKey() : '';
                const param = {
                    ...structuredClone(filter),
                    Supplier: sSupplier,
                    DdtDate: formatter._formatDdtDate(filter.DdtDate)
                };
                await this.getLista_movimenti_ordine(param);
            } catch (err) {
                const messageError = "Errore nel recupero delle informazioni"
                sap.m.MessageBox.error(messageError)
            } finally {
                this._addRowForCreateInvoice.setBusy(false)
            }
        },

        //value help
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
                        multiInputId: "SupplierFilter",
                    }, false
                );

            }.bind(this));
        },
        onSelezionaOrdine: async function () {
            const { SelectedInvoice: headerInfo = {} } = this.getView().getModel().getProperty("/")
            const dati = await this._getDatiRegistrazione(headerInfo);
            if (!dati) {
                return;
            }
        },
        //filterbar
        onFilterBarClear: function () {
            this.getView().getModel("assignSAPDocument").setProperty("/filter", {
                Supplier: '',
                Company: '',
                PurchOrd: '',
                DdtNumber: '',
                DdtDate: ''
            })
        },
        onChangeMultiInput: function (oEvent) {
            let token = oEvent.getSource().getTokens()
            let valueInput = oEvent.getSource().getValue()
            if (!!valueInput) {
                oEvent.getSource().setValueState("Error")
                oEvent.getSource().setValueStateText("Per selezionare un fornitore, utilizzare la funzione di ricerca anziché l’inserimento manuale")
            } else {
                oEvent.getSource().setValueState("None")
                oEvent.getSource().setValueStateText(null)

            }
        },
        //DATI REGISTRAZIONE
        _getDatiRegistrazione: async function (sDocumentDate) {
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

            this._oDlgDati.setModel(new JSONModel({
                minDate: minDate,
                maxDate: oggi,
                PostingDate: oggi,
                DocumentType: "",
                TaxCode: ""
            }), "dlg");

            return new Promise((resolve) => {
                this._bindDocumentTypes()
                this._resolveDati = resolve;
                this._oDlgDati.open();
            });
        },
        onDialogConferma: async function (oEvent) {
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
                    const payload = createStructure.getInvoiceData(header, supplierInfo, row, false)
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
        onConfermaRegistrazione: function () {
            const dati = this._oDlgDati.getModel("dlg").getData();

            if (!dati.PostingDate || !this.byId("dpRegistrazione").isValidValue()) {
                MessageBox.error("Data registrazione non valida");
                return;
            }
            if (!dati.DocumentType || !dati.TaxCode) {
                MessageBox.error("Compila tipo documento e codice IVA");
                return;
            }

            this._oDlgDati.close();
            this._resolveDati({ ...dati });
        },

        onAnnullaRegistrazione: function () {
            this._oDlgDati.close();
            this._resolveDati(null);
        },
        onChangePostingDate: function (oEvent) {
            const oPicker = oEvent.getSource()
            const bValid = oEvent.getParameter("valid")
            const bOk = bValid && !!oPicker.getValue();

            oPicker.setValueState(bOk ? "None" : "Error");
            oPicker.setValueStateText("Inserire una data compresa tra la data fattura e oggi");

            return bOk;
        },

        // //gestione filtri 
        // _getDocTypeFilters: function () {
        //     const oDlgModel = this.getView().getModel()
        //     return [
        //         new Filter("Bukrs", "EQ", oDlgModel.getProperty("/SelectedInvoice/CompanyCode")),
        //         new Filter("BlartAde", "EQ", oDlgModel.getProperty("/SelectedInvoice/TipoDocAdE"))
        //     ];
        // },

        // _bindDocumentTypes: async function () {
        //     const oDlgModel = this._oDlgDati.getModel("dlg");
        //     const oSelect = this.byId("selDocType");

        //     oSelect.bindAggregation("items", {
        //         path: "mainService>/ZC_EIM_TPDOP",
        //         filters: this._getDocTypeFilters(),
        //         template: new sap.ui.core.ListItem({
        //             key: "{mainService>Blart}",
        //             text: "{mainService>Blart}",
        //             additionalText: "{mainService>BlartAde}"
        //         }),
        //         templateShareable: false,
        //         events: {
        //             dataReceived: (oEvt) => {
        //                 if (oEvt.getParameter("error")) { return; }
        //                 if (oDlgModel.getProperty("/DocumentType")) { return; }

        //                 const aCtx = oEvt.getSource().getCurrentContexts();
        //                 const oDefault = aCtx
        //                     .map((oCtx) => oCtx.getObject())
        //                     .find((o) => o.Xdeft === true || o.Xdeft === "X");

        //                 if (oDefault) {
        //                     oDlgModel.setProperty("/DocumentType", oDefault.Blart);
        //                 }
        //             }
        //         }
        //     });
        // },
        // //valuehelp taxcode number
        // onTaxCodeValueHelp: function () {
        //     const oDlgModel = this._oDlgDati.getModel("dlg");
        //     const oODataModel = this.getOwnerComponent().getModel("mainService");
        //     const sCompany = this.getView().getModel().getProperty("/SelectedInvoice/CompanyCode");
        //     const oVHModel = new JSONModel({ items: [] });

        //     const oVHD = new ValueHelpDialog({
        //         title: "Codice IVA",
        //         supportMultiselect: false,
        //         supportRanges: false,
        //         key: "TaxCode",
        //         descriptionKey: "TaxCodeName",
        //         ok: (oEvt) => {
        //             const oToken = oEvt.getParameter("tokens")[0];
        //             if (oToken) {
        //                 const sKey = oToken.getKey();
        //                 const oRow = oVHModel.getProperty("/items").find((r) => r.TaxCode === sKey) || {};
        //                 oDlgModel.setProperty("/TaxCode", sKey);
        //                 oDlgModel.setProperty("/TaxCodeName", oRow.TaxCodeName || "");
        //             }
        //             oVHD.close();
        //         },
        //         cancel: () => oVHD.close(),
        //         afterClose: () => oVHD.destroy()
        //     });

        //     const fnFilter = () => {
        //         const sQuery = oBasicSearch.getValue();
        //         oVHD.getTableAsync().then((oTable) => {
        //             const oBinding = oTable.getBinding("rows") || oTable.getBinding("items");
        //             if (!oBinding) { return; }
        //             oBinding.filter(sQuery ? [new Filter({
        //                 filters: [
        //                     new Filter("TaxCode", FilterOperator.Contains, sQuery),
        //                     new Filter("TaxCodeName", FilterOperator.Contains, sQuery)
        //                 ],
        //                 and: false
        //             })] : []);
        //         });
        //     };

        //     const oBasicSearch = new SearchField({ search: fnFilter });
        //     const oFilterBar = new FilterBar({
        //         advancedMode: true,
        //         isRunningInValueHelpDialog: true,
        //         basicSearch: oBasicSearch,
        //         search: fnFilter
        //     });
        //     oVHD.setFilterBar(oFilterBar);

        //     oVHD.getTableAsync().then((oTable) => {
        //         oTable.setModel(oVHModel);
        //         oTable.setModel(new JSONModel({
        //             cols: [
        //                 { label: "Codice", template: "TaxCode", width: "8rem" },
        //                 { label: "Descrizione", template: "TaxCodeName" }
        //             ]
        //         }), "columns");

        //         if (oTable.bindRows) {
        //             oTable.bindRows("/items");
        //         } else {
        //             oTable.bindItems({
        //                 path: "/items",
        //                 template: new ColumnListItem({
        //                     type: "Active",
        //                     cells: [new Text({ text: "{TaxCode}" }), new Text({ text: "{TaxCodeName}" })]
        //                 })
        //             });
        //         }
        //         oVHD.update();
        //     }).catch((e) => console.error("Errore tabella VHD", e));

        //     oVHD.setBusy(true);
        //     oODataModel.read("/ZEIM_TaxCode", {
        //         filters: [new Filter("CompanyCode", FilterOperator.EQ, sCompany)],
        //         urlParameters: { "$top": 1000 },
        //         success: (oData) => {
        //             oVHModel.setProperty("/items", oData.results || []);
        //             oVHD.setBusy(false);
        //             oVHD.update();
        //         },
        //         error: (e) => {
        //             oVHD.setBusy(false);
        //             console.error("Errore lettura ZEIM_TaxCode", e);
        //         }
        //     });

        //     this._oDlgDati.addDependent(oVHD);
        //     oVHD.open();
        // },


    });
});