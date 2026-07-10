sap.ui.define([
    './BaseController',
    'sap/ui/model/json/JSONModel',
    '../model/formatter',
    'sap/m/library',
    'sap/ui/model/Filter',
    'sap/m/MessageBox',
    'sap/ui/model/FilterOperator'
], function (BaseController, JSONModel, formatter, mobileLibrary, Filter, FilterOperator, MessageBox) {
    "use strict";

    // shortcut for sap.m.URLHelper
    var URLHelper = mobileLibrary.URLHelper;

    return BaseController.extend("com.wel.issuetoworkorder.controller.Batch", {

        formatter: formatter,

        /* =========================================================== */
        /* lifecycle methods                                           */
        /* =========================================================== */

        onInit: function () {
            // console.log("Inside Batch Controller. JS ....")

            this.getRouter().getRoute("batch").attachPatternMatched(this._onDetailMatched, this);

        },

        onAfterRendering: function () {
            this.disableScrollInInputFields("id_postQtyInput");
        },

        _onDetailMatched: function (oEvent) {

            this.workOrderNo = oEvent.getParameter("arguments").workOrderNo;
            this.subItemNo = oEvent.getParameter("arguments").subItemNo;
            this.itemNo = oEvent.getParameter("arguments").itemNo;

            this._getMatchedSplitItemdAndBind();

        },

        _getMatchedSplitItemdAndBind: function () {
            const self = this;
            self.byId('id_copyBatchButon').setVisible(false);

            let splitItemModel = new JSONModel({ result: [] });
            this.oView.byId("idSplitItemsTable").setModel(splitItemModel, "splitItemJSON");

            //GLOBAL MODEL DEFINED IN DETAIL PAGE
            let oGlobalSplitItemModel = this.getOwnerComponent().getModel("globalSplitItemModel");

            //TO GET ACCESS FOR ONLY SPLIT ITEMS WHICH SATISFY CONDITION
            var aCurrentSplitItemData = oGlobalSplitItemModel.getProperty("/result")
                .filter((globalItem) => {
                    return (globalItem.Subitemno === this.itemNo && globalItem.IsSplit !== 'X');
                });

            // console.log("current Table Split Items to be shown >>", aCurrentSplitItemData);

            let proxyItemsInSplitPage = []
            aCurrentSplitItemData.forEach((item) => {
                let oItemEntity = {};
                oItemEntity.Batchno = item.Batchno;
                oItemEntity.Confirmflag = item.Confirmflag;
                oItemEntity.IsSplit = item.IsSplit;
                oItemEntity.Issuedquantity = item.Issuedquantity;
                oItemEntity.ItemType = item.ItemType;
                oItemEntity.Itemno = item.Itemno;
                oItemEntity.Materialno = item.Materialno;
                oItemEntity.Orderno = item.Orderno;
                oItemEntity.PickUser = item.PickUser;
                oItemEntity.Pickno = item.Pickno;
                oItemEntity.Plant = item.Plant;
                oItemEntity.Postingquantity = item.Postingquantity;
                oItemEntity.RequiredQuantity = item.RequiredQuantity;
                oItemEntity.ReservationItemno = item.ReservationItemno;
                oItemEntity.Reservationno = item.Reservationno;
                oItemEntity.Serialno = item.Serialno;
                oItemEntity.ShortText = item.ShortText;
                oItemEntity.Sloc = item.Sloc;
                oItemEntity.StorageBin = item.StorageBin;
                oItemEntity.Subitemno = item.Subitemno;
                oItemEntity.Uom = item.Uom;
                oItemEntity.Activity = item.Activity;
                oItemEntity.Recipient = item.Recipient;
                oItemEntity.MaterialGroup = item.MaterialGroup;


                // for DC002 MATERIALS COPY REQURIED QTY IN POSTING QTY. IF USER WANTS HE WILL CHANGE IT.
                if (oItemEntity.MaterialGroup === "DC002") {
                    oItemEntity.Postingquantity = oItemEntity.RequiredQuantity;
                    self.byId('id_copyBatchButon').setVisible(true);
                }

                proxyItemsInSplitPage.push(oItemEntity);

            });


            let aCurrentSplitItemHeader = oGlobalSplitItemModel.getProperty("/result")
                .filter((item) => {
                    return (item.Itemno === this.itemNo && item.IsSplit === 'X');
                });
            // console.log("current Table Split Header to be shown >>", aCurrentSplitItemHeader);

            //SET HEADER TITLE FOR DETAIL PAGE
            this.oView.byId("idBatchOrderNo").setText(this.workOrderNo);
            this.oView.byId("idBatchMaterialNo").setText(aCurrentSplitItemHeader[0].Materialno);
            this.oView.byId("idBatchDesc").setText(aCurrentSplitItemHeader[0].ShortText);

            //CREATING MODEL JUST TO BIND SPLIT ITEM OF PARTICULAR HEADER ITEM IN TABLE
            splitItemModel = new JSONModel({ result: proxyItemsInSplitPage });
            this.oView.byId("idSplitItemsTable").setModel(splitItemModel, "splitItemJSON");


        },

        onSearchSplitItem: function (oEvent) {
            //get entered value from searchfield
            let sSearchQuery = oEvent.getParameter("newValue");

            let aFilters, oFilter, oBinding;

            if (sSearchQuery && sSearchQuery.length > 0) {
                // console.log("search query is from onSearch ", sSearchQuery);

                // add filters for search
                aFilters = [];
                if (sSearchQuery && sSearchQuery.length > 0) {
                    aFilters.push(new sap.ui.model.Filter({
                        path: "Itemno",
                        operator: sap.ui.model.FilterOperator.Contains,
                        value1: sSearchQuery
                    }));
                    oFilter = new Filter({ filters: aFilters, and: false });  // OR filter                    
                } else {
                    oFilter = null;
                    // console.log("search query is empty !! setting filters to null");
                }
            }

            // update list binding
            oBinding = oEvent.getSource().getParent().getParent().getBinding("items");
            oBinding.filter(oFilter, "Application");

            let rowItemCount = this.oView.byId("idSplitItemsTable").getItems().length;
            this._setWOItemsTableTitle(rowItemCount);
        },

        /*
         * Set the full screen mode to false and navigate to list page
         */
        onCloseDetailPress: function () {

            this.getModel("appView").setProperty("/actionButtonsInfo/endColumn/fullScreen", false);
            // No item should be selected on list after detail page is closed
            // this.getOwnerComponent().oListSelector.clearListListSelection();
            this.getRouter().navTo("object", {
                workOrderNo: this.workOrderNo
            });
        },

        /**
         * Toggle between full and non full screen mode.
         */
        toggleFullScreen: function () {

            var bFullScreen = this.getModel("appView").getProperty("/actionButtonsInfo/endColumn/fullScreen");
            this.getModel("appView").setProperty("/actionButtonsInfo/endColumn/fullScreen", !bFullScreen);
            if (!bFullScreen) {
                // store current layout and go full screen
                this.getModel("appView").setProperty("/previousLayout", this.getModel("appView").getProperty("/layout"));
                this.getModel("appView").setProperty("/layout", "EndColumnFullScreen");
            } else {
                // reset to previous layout
                this.getModel("appView").setProperty("/layout", this.getModel("appView").getProperty("/previousLayout"));
            }
        },

        onChangeOfBatchValue: function (oEvent) {

            var oRow = oEvent.oSource.getParent();
            var aCells = oRow.getCells();
            let batchId = aCells[6];
            let postQtyId = aCells[5];

            if (batchId.getValue().length === 0 && (parseInt(postQtyId.getValue()) === 0 || isNaN(parseInt(postQtyId.getValue())))) {
                postQtyId.addStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.None);

                batchId.addStyleClass("input_css");
                batchId.setValueState(sap.ui.core.ValueState.None);

            } else if (batchId.getValue().length !== 0 && (parseInt(postQtyId.getValue()) === 0 || isNaN(parseInt(postQtyId.getValue())))) {
                postQtyId.removeStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.Error);
                postQtyId.setValueStateText("Posting quantity is mandatory");
            } else if (batchId.getValue().length !== 0 && (parseInt(postQtyId.getValue()) !== 0 || !isNaN(parseInt(postQtyId.getValue())))) {
                batchId.addStyleClass("input_css");
                batchId.setValueState(sap.ui.core.ValueState.None);
            } else if ((batchId.getValue().length === 0) && ((parseInt(postQtyId.getValue()) !== 0) || !isNaN(parseInt(postQtyId.getValue())))) {
                batchId.removeStyleClass("input_css");
                batchId.setValueState(sap.ui.core.ValueState.Error);
                batchId.setValueStateText("Batch is mandatory");
            }
        },

        onChangeOfPostQty: function (oEvent) {

            const sMaterialGroup = oEvent.getSource().getBindingContext('splitItemJSON').getObject().MaterialGroup;
            const oRow = oEvent.oSource.getParent();
            const aCells = oRow.getCells();
            const oBatchfieldControlRef = aCells[6];
            // console.log('oBatchfieldControlRef value is ', aCells[6].getValue());
            const oPostingQtyControlRef = aCells[5];
            // console.log('oPostingQtyControlRef is ', aCells[5].getValue());

            const requiredQty = parseInt(aCells[3].getText());
            const postingQty = parseInt(aCells[5].getValue());
            // let issuedQty = parseInt(aCells[2].getText());
            // let requiredQty = requiredQty;

            if (oBatchfieldControlRef.getValue().length !== 0 && (parseInt(oPostingQtyControlRef.getValue()) === 0 || isNaN(parseInt(oPostingQtyControlRef.getValue())))) {
                this.removeStyleClassAndSetErrorState(oPostingQtyControlRef, "Posting quantity is mandatory");
                // oPostingQtyControlRef.removeStyleClass("input_css");
                // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.Error);
                // oPostingQtyControlRef.setValueStateText("Posting quantity is mandatory");

            } else if (!isNaN(postingQty) && oBatchfieldControlRef.getValue().length !== 0) {
                if (postingQty < requiredQty) {
                    if (postingQty < 0) {
                        this.removeStyleClassAndSetErrorState(oPostingQtyControlRef, "Invalid quantity");
                        // oPostingQtyControlRef.removeStyleClass("input_css");
                        // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.Error);
                        // oPostingQtyControlRef.setValueStateText("Invalid quantity.");
                    } else {
                        this.addStyleClass(oPostingQtyControlRef);
                        // oPostingQtyControlRef.addStyleClass("input_css");
                        // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.None);
                    }

                } else if (requiredQty === postingQty || sMaterialGroup === 'DC002') {
                    this.addStyleClass(oPostingQtyControlRef);
                    // oPostingQtyControlRef.addStyleClass("input_css");
                    // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.None);
                } else {
                    this.removeStyleClassAndSetErrorState(oPostingQtyControlRef, "Cannot exceed required quantity");
                    // oPostingQtyControlRef.removeStyleClass("input_css");
                    // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.Error);
                    // oPostingQtyControlRef.setValueStateText("Cannot exceed required quantity.");
                }
            } else if ((oBatchfieldControlRef.getValue().length === 0) && ((postingQty === 0) || isNaN(postingQty))) {
                this.addStyleClass(oPostingQtyControlRef);
                // oPostingQtyControlRef.addStyleClass("input_css");
                // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.None);

                this.addStyleClass(oBatchfieldControlRef);
                // oBatchfieldControlRef.addStyleClass("input_css");
                // oBatchfieldControlRef.setValueState(sap.ui.core.ValueState.None);

            } else if ((oBatchfieldControlRef.getValue().length === 0) && ((postingQty !== 0) || !isNaN(postingQty))) {

                if (postingQty < 0) {
                    // below lines not requried
                    // oBatchfieldControlRef.addStyleClass("input_css");
                    // oBatchfieldControlRef.setValueState(sap.ui.core.ValueState.None);

                    this.removeStyleClassAndSetErrorState(oPostingQtyControlRef, "Invalid quantity");
                    // oPostingQtyControlRef.removeStyleClass("input_css");
                    // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.Error);
                    // oPostingQtyControlRef.setValueStateText("Invalid quantity.");

                } else {
                    this.removeStyleClassAndSetErrorState(oBatchfieldControlRef, "Batch is mandatory");

                    // oBatchfieldControlRef.removeStyleClass("input_css");
                    // oBatchfieldControlRef.setValueState(sap.ui.core.ValueState.Error);
                    // oBatchfieldControlRef.setValueStateText("Batch is mandatory");
                }

                if (postingQty < requiredQty) {
                    if (postingQty < 0) {
                        // unneccessary use of these lines.
                        // this.addStyleClass(oBatchfieldControlRef);
                        // oBatchfieldControlRef.addStyleClass("input_css");
                        // oBatchfieldControlRef.setValueState(sap.ui.core.ValueState.None);

                        this.removeStyleClassAndSetErrorState(oPostingQtyControlRef, "Invalid quantity");
                        // oPostingQtyControlRef.removeStyleClass("input_css");
                        // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.Error);
                        // oPostingQtyControlRef.setValueStateText("Invalid quantity.");

                    } else {
                        this.addStyleClass(oPostingQtyControlRef);
                        // oPostingQtyControlRef.addStyleClass("input_css");
                        // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.None);
                    }

                } else if (requiredQty === postingQty || sMaterialGroup === 'DC002') {
                    this.addStyleClass(oPostingQtyControlRef);
                    // oPostingQtyControlRef.addStyleClass("input_css");
                    // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.None);
                } else {
                    this.removeStyleClassAndSetErrorState(oPostingQtyControlRef, "Cannot exceed required quantity.");
                    // oPostingQtyControlRef.removeStyleClass("input_css");
                    // oPostingQtyControlRef.setValueState(sap.ui.core.ValueState.Error);
                    // oPostingQtyControlRef.setValueStateText("Cannot exceed required quantity.");
                }
            }

        },

        _updatedPostingQuantity: function (updatedItems) {
            var totalPostQty = 0;
            updatedItems.forEach(cItem => {
                if (!isNaN(parseInt(cItem.Postingquantity)))
                    totalPostQty += parseInt(cItem.Postingquantity);
            });
            return totalPostQty;
        },

        onSaveSplitItems: function () {

            //GET UPDATED DATA FROM TABLE MODEL
            let currentTableModel = this.oView.byId("idSplitItemsTable").getModel("splitItemJSON");
            let currentTableData = currentTableModel.getProperty("/result");
            // console.log("Current table result >>> ", currentTableData);

            //GET DATA FROM GLOBAL MODEL
            let globalSplitItemModel = this.getOwnerComponent().getModel("globalSplitItemModel");
            var aGlobalSplitItems = globalSplitItemModel.getProperty("/result");

            // var totalPostQty = 0;
            let updatedPostQty = this._updatedPostingQuantity(currentTableData);

            let updatedRecord = [];

            //TO CHECK ANY RECORD GOT UPDATED IN CURRENT TABLE
            currentTableData.forEach((cItem) => {
                aGlobalSplitItems.forEach((gItem) => {
                    if (cItem.Itemno === gItem.Itemno && cItem.Subitemno === gItem.Subitemno) {
                        if (cItem.Batchno !== gItem.Batchno ||
                            (parseInt(cItem.Postingquantity) !== parseInt(gItem.Postingquantity) && !isNaN(parseInt(cItem.Postingquantity))) ||
                            (cItem.ItemType === 'STOCK' && (parseInt(cItem.Postingquantity) !== parseInt(gItem.Postingquantity)))) {
                            updatedRecord.push(cItem);
                        }
                        return;
                    }
                });
            });

            //IF ANY RECORD GOT UPDATED THEN MAKE CHANGES IN GLOBAL MODEL 
            if (updatedRecord.length > 0) {
                updatedRecord.forEach((updatedItem) => {

                    //UPDATED RECORD 
                    let repeatedData = aGlobalSplitItems.find(x =>
                        x.Itemno === updatedItem.Itemno && x.Subitemno === updatedItem.Subitemno
                    );

                    //SPLI ITEM HEADER TO BE CHANGED
                    let repeatedHeader = aGlobalSplitItems.find(x =>
                        repeatedData.Subitemno === x.Itemno
                    );

                    // console.log("REPEATED HEADER ", repeatedHeader);

                    if (updatedPostQty > 0) {
                        repeatedHeader.ShowBatchFlag = false;
                        repeatedHeader.ShowPostQtyFlag = false;
                        repeatedHeader.Postingquantity = updatedPostQty;
                    } else {
                        if (repeatedHeader.ItemType === 'STOCK') {
                            repeatedHeader.ShowBatchFlag = false;
                            repeatedHeader.ShowPostQtyFlag = true;
                        } else if (repeatedHeader.ItemType === 'LABEL') {
                            repeatedHeader.ShowBatchFlag = false;
                            repeatedHeader.ShowPostQtyFlag = false;
                        } else {
                            repeatedHeader.ShowBatchFlag = true;
                            repeatedHeader.ShowPostQtyFlag = true;
                        }
                        repeatedHeader.Postingquantity = "";
                    }

                    // console.log("REPEATED DATA INSIDE GLOBAL CHECK >> ", repeatedData);

                    //UPDATE BATCH AND POSTING QUANTITY OF UPDATED RECORD IN GLOBAL MODEL
                    repeatedData.Batchno = updatedItem.Batchno;
                    repeatedData.Postingquantity = updatedItem.Postingquantity;
                });

                // console.log("GLOBAL SPLIT ITEM", aGlobalSplitItems);

                //SAVE CHANGES IN GLOBAL MODEL
                globalSplitItemModel.setProperty("/result", aGlobalSplitItems);
                this.onCloseDetailPress();

            } else {
                //IF NO RECORD SAVED THROW ERROR
                let warningMsg = this.getResourceBundle().getText("XLBL_No_ITEM_CHANGE");
                this.showMessage("Warning", warningMsg);
            }


        },

        onCancelSplitItem: function () {
            this.onCloseDetailPress();
        },

        onCopyBatchPress: function (oEvent) {
            const oTableModel = oEvent.getSource().getParent().getParent().getModel('splitItemJSON');
            let oModelData = oTableModel.getProperty('/result');
            const firstRowBatchData = oModelData[0].Batchno;
            oModelData.forEach((rowData) => {
                rowData.Batchno = firstRowBatchData;
            });
            oTableModel.setProperty('/result', oModelData);
        }

    });

});