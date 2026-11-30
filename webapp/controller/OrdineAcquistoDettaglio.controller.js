sap.ui.define([
    "./BaseController",
    "sap/m/MessageToast",
    "../model/API",
    "sap/ui/model/Filter",
    "../model/formatter",
    "../model/mockData",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/routing/History"
], function (BaseController, MessageToast, API, Filter, formatter, mockData, JSONModel, History) {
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
                sap.ui.core.BusyIndicator.show(0);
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

                this.getView().setModel(new sap.ui.model.json.JSONModel({ SelectedInvoice: data?.results?.[0], SupplierInfo: supplier, row: [] }));
                this.getView().bindElement({ path: "/SelectedInvoice" });


                await this._loadDettaglioFattura(sInvoiceId);
                this._updateTotal();
            } catch (e) {
            } finally {
                sap.ui.core.BusyIndicator.hide(0);
            }
        },
        onOpenDialogForAdd: async function () {
            if (!this._addRowForCreateInvoice) {
                this._addRowForCreateInvoice = await this.loadFragment({
                    name: "com.zeim.fatturazionepassiva.view.fragments.dialogCreaFattura"
                });
                this.getView().addDependent(this._addRowForCreateInvoice);
            }
            this.getView().setModel(new sap.ui.model.json.JSONModel({
                data: mockData.getMockDataCreateInvoiceSap()
            }), "createInvoice")
            this._addRowForCreateInvoice.open();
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
        onAddRow: function () {
            const objSelected = this.getView().getModel("createInvoice").getProperty("/objSelected")
            this.getView().getModel().setProperty("/row", this.getView().getModel().getProperty("/row").concat(objSelected))
            this.getView().getModel().updateBindings()
            this.onCloseUploadDialog()
        },
        onCloseUploadDialog: function () {
            this._addRowForCreateInvoice.close();
        }

    });
});