sap.ui.define([
    './BaseController',
    'sap/ui/model/json/JSONModel',
    '../model/formatter',
    'sap/m/library',
    'sap/m/MessageBox'
], function (BaseController, JSONModel, formatter, mobileLibrary, MessageBox) {
    "use strict";

    return BaseController.extend("com.wel.issuetoworkorder.controller.Serial", {

        formatter: formatter,

        /* =========================================================== */
        /* lifecycle methods                                           */
        /* =========================================================== */

        onInit: function () {
            // console.log("Inside Serial Controller. JS ....");
            this._isSmartMeter = null;
            this._serialPostingQuantity = null;
            this.getRouter().getRoute("serial").attachPatternMatched(this._onSerialMatched, this);

        },

        _onSerialMatched: function (oEvent) {

            this.workOrderNo = oEvent.getParameter("arguments").orderNo;
            this.Itemno = oEvent.getParameter("arguments").itemNo;
            this.materialno = oEvent.getParameter("arguments").materialNo;

            this._getMatchedSerialItemAndBind();

        },

        _getMatchedSerialItemAndBind: function(){

           debugger 
            let oGlobalWOResNavModel = this.getOwnerComponent().getModel("globalSplitItemModel");
            let oSelectedItem = oGlobalWOResNavModel.getProperty("/result")
                                .filter((item) => {
                                    return item.Itemno === this.Itemno;
                                });
            let rowCountSerial = parseInt(oSelectedItem[0].Postingquantity);
            this._serialPostingQuantity = rowCountSerial;
            this._isSmartMeter =oSelectedItem[0].IsSmartmeter;
            //Serial table title
            
            this.oView.byId("idSerialItemNo").setText(this.Itemno);
            this.oView.byId("idSerialMatNo").setText(this.materialno);
            this.oView.byId("idSerialDesc").setText(oSelectedItem[0].ShortText);
            this.byId("idSmartVBox").setVisible(this._isSmartMeter);
            this.byId("idSerialItemTable").setVisible(!this._isSmartMeter);

            let serialItemData = [];
            if(!this._isSmartMeter){
            let sTitle = this.getResourceBundle().getText("XLBL_SERIAL_TABLE_TITLE")+" ("+ rowCountSerial+")";
            this.oView.byId("serialTableTitle").setText(sTitle);
            if(oSelectedItem[0].WorkOrderSerialNav.hasOwnProperty("result")){
                if( parseInt(oSelectedItem[0].Postingquantity) !== oSelectedItem[0].WorkOrderSerialNav.result.length){
                    serialItemData = this._prepareNewRows(rowCountSerial);
                } else {
                    serialItemData = this._getSavedRecordFromGlobalModel(oSelectedItem[0].WorkOrderSerialNav);
                }
            
            } else {
                serialItemData = this._prepareNewRows(rowCountSerial);
            }
            
            let serialModel = new JSONModel({result: serialItemData});
            this.oView.byId("idSerialItemTable").setModel(serialModel, "serialItemJSON");
            }else {
                this._createSmartMeterSerialModel();
                this.getModel("oSmartMeterSerialModel").setProperty("/SerialStart", oSelectedItem[0].SerialStart);
                this.getModel("oSmartMeterSerialModel").setProperty("/SerialEnd", oSelectedItem[0].SerialEnd);                
            }
        },

        _prepareNewRows: function(rowCountSerial){

            let serialItemData = [];
            for (let index = 1; index <= rowCountSerial; index++) {
                let oItemEntity = {};
                oItemEntity.Orderno = this.workOrderNo;
                oItemEntity.Itemno = this.Itemno;
                oItemEntity.Subitemno = index;
                oItemEntity.Serialno = "";
                serialItemData.push(oItemEntity);
            }
            return serialItemData;
        },

        _getSavedRecordFromGlobalModel: function(savedRecord){
            
            let aSavedSerial = savedRecord.result;
            let aSavedSerialItem = [];
        
            for(let index = 0; index < aSavedSerial.length ; index++){
                let oSavedEntry = {};
                oSavedEntry.Orderno = aSavedSerial[index].Orderno;
                oSavedEntry.Itemno = aSavedSerial[index].Itemno;
                oSavedEntry.Subitemno = index+1;
                oSavedEntry.Serialno = aSavedSerial[index].Serialno;
                aSavedSerialItem.push(oSavedEntry);
            }
            return aSavedSerialItem;
        },

        onSaveSerialItems: function(){
            //get global model..
            debugger
            let oGlobalWOResNavModel = this.getOwnerComponent().getModel("globalSplitItemModel");
            let data = oGlobalWOResNavModel.getProperty("/result");

            let itemSelected = oGlobalWOResNavModel.getProperty("/result").filter((item) => {
                return item.Itemno === this.Itemno;
            });
            // console.log("SELECTED ITEM >> ", itemSelected);

            let itemIndex =  oGlobalWOResNavModel.getProperty("/result").findIndex((item) => {
                
                return item.Itemno === this.Itemno;
            });
            // console.log("index of selected item >> ", itemIndex);
            if(!this._isSmartMeter){
            //get local serial table model..
            let oSerialTableModel = this.getView().byId("idSerialItemTable").getModel("serialItemJSON");
            let aUpdatedSerialItems = oSerialTableModel.getProperty("/result");
            // console.log("serialData from table->" ,aUpdatedSerialItems);

            let bIsSerialFieldEmpty = this._highlightEmpltyFields(aUpdatedSerialItems);
            if (bIsSerialFieldEmpty === true) {
                this.showMessage("Warning", "Serials cannot be empty");
            } else {

                data.map((item)=>{
                    if(item.Itemno === this.Itemno){
                        item.ButtonType = "Default";
                    }
                })
                oGlobalWOResNavModel.setProperty("/result",data)
            
                let aserialData = [];
                aUpdatedSerialItems.forEach((updatedItem) => {
                    let oData = {};
                    oData.Orderno = updatedItem.Orderno;
                    oData.Itemno = updatedItem.Itemno;
                    oData.Serialno = updatedItem.Serialno;
                    oData.Subitemno = updatedItem.Subitemno.toString();
                    aserialData.push(oData);
                })

                //bind the serial data to global item model..
                oGlobalWOResNavModel.setProperty("/result/"+itemIndex+"/WorkOrderSerialNav", {result: aserialData});
                
                this.onCloseSerialPress();
            }
        }else {
            const oSmartmeterSerialItems = this.getModel("oSmartMeterSerialModel").getProperty("/");
            const serialStart = oSmartmeterSerialItems.SerialStart;
            const serialEnd = oSmartmeterSerialItems.SerialEnd;
            if(serialStart && serialEnd){
            data.map((item)=>{
                if(item.Itemno === this.Itemno){
                    item.ButtonType = "Default";
                    const aParts = this.parseScanValue(serialStart);                                                        
                    item.SerialStart = serialStart;
                    item.SerialEnd = serialEnd;
                    item.SerialPrefix = aParts[0];
                    item.SerialSuffix = aParts[2];
                    item.SerialStartCntr = Number(aParts[1]);                            
                    item.Issplit = false;
                }
            })
            oGlobalWOResNavModel.setProperty("/result",data)
            this.onCloseSerialPress();
            }else {
                this.showMessage("Warning", "Serials cannot be empty");
            }
            
        }

        },

        _highlightEmpltyFields : function (aSerialItems) {

            //validate the posting qty field and batch field again to find out empty fields.
            let bSerialFlag = false;
            aSerialItems.forEach((item) => {
                if (bSerialFlag === true) return;
                if (item.Serialno === "") {
                    bSerialFlag = true;
                }
            });
            return bSerialFlag;
    
        },

        /*
         * Set the full screen mode to false and navigate to list page
         */
        onCloseSerialPress: function () {

            this.getModel("appView").setProperty("/actionButtonsInfo/endColumn/fullScreen", false);
            // No item should be selected on list after detail page is closed
            // this.getOwnerComponent().oListSelector.clearListListSelection();
            this.getRouter().navTo("object", {
                workOrderNo: this.workOrderNo
            },true);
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

        onCancelSerialItems: function(){
            this.onCloseSerialPress();
        },

        _createSmartMeterSerialModel: function () {
            const oData = {
                SerialPrefix: "",
                SerialSuffix: "",
                SerialStartCntr: "",
                SerialStart: "",
                SerialEnd: ""
            }
            const oJsonModel = new JSONModel(oData);
            this.setModel(oJsonModel, "oSmartMeterSerialModel")
        },

        onInputValueHelpRequest: function (oEvent) {
            debugger
            const that = this;
            var oInput = oEvent.getSource(); // Get the input field where the scan was triggered
            const oEndSerial = this.byId("idEndSerialInput");
            if (sap.ndc && sap.ndc.BarcodeScanner) {
                sap.ndc.BarcodeScanner.scan(
                    function (mResult) {
                        console.log(mResult.text);
                        oInput.setValue(mResult.text);
                        oEndSerial.setValue((Number(mResult.text) + Number(that._serialPostingQuantity)) - 1);
                    },
                    function (Error) {
                        sap.m.MessageToast.show("Scanning failed: " + Error);
                    }
                );
            } else {
                sap.m.MessageToast.show("Barcode scanning is not supported on this device.");
            }
        },

        onSerialStartInputChange: function (oEvent) {
            var oInput = oEvent.getSource();
            const oEndSerial = this.byId("idEndSerialInput");
            const sSerialStart = oInput.getValue();
            if (sSerialStart) {
                const aParts = this.parseScanValue(sSerialStart);
                oEndSerial.setValue(aParts[0] + ((Number(aParts[1]) + Number(this._serialPostingQuantity)) - 1) + aParts[2]);                
            }
        },

        onScanSuccess: function (oEvent) {
            const that = this;
            const sScannedValue = oEvent.getParameter("text");
            const oSerialInput = this.byId("idStartSerialInput");
            const oEndSerialInput = this.byId("idEndSerialInput");
        
            if (sScannedValue) {
                const aParts = this.parseScanValue(sScannedValue);
                console.log("Scanned Value:", sScannedValue);
                oSerialInput.setValue(sScannedValue);
                oEndSerialInput.setValue(aParts[0] + ((Number(aParts[1]) + Number(that._serialPostingQuantity)) - 1) + aParts[2]);                
            } else {
                sap.m.MessageToast.show("No barcode detected.");
            }
        },

        
        parseScanValue : function(sScan) {
            // Regular expression to match prefix, number, and suffix
            const match = sScan.match(/^(\D+)?(\d+)(\D+)?$/); 
        
            // Check if input matches the pattern
            if (match) {
                // Return the captured groups, excluding the full match (match[0])
                return [match[1] || "", match[2], match[3] || ""];
            } else {
                return [];
            }
        }
    });

});