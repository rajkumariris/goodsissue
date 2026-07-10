sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "sap/m/MessageBox"
], function (Controller, History, MessageBox) {
    "use strict";

    return Controller.extend("com.wel.issuetoworkorder.controller.BaseController", {
        /**
         * Convenience method for accessing the router in every controller of the application.
         * @public
         * @returns {sap.ui.core.routing.Router} the router for this component
         */
        getRouter: function () {
            return this.getOwnerComponent().getRouter();
        },

        /**
         * Convenience method for getting the view model by name in every controller of the application.
         * @public
         * @param {string} sName the model name
         * @returns {sap.ui.model.Model} the model instance
         */
        getModel: function (sName) {
            return this.getView().getModel(sName);
        },

        /**
         * Convenience method for setting the view model in every controller of the application.
         * @public
         * @param {sap.ui.model.Model} oModel the model instance
         * @param {string} sName the model name
         * @returns {sap.ui.mvc.View} the view instance
         */
        setModel: function (oModel, sName) {
            return this.getView().setModel(oModel, sName);
        },

        /**
         * Convenience method for getting the resource bundle.
         * @public
         * @returns {sap.ui.model.resource.ResourceModel} the resourceModel of the component
         */
        getResourceBundle: function () {
            return this.getOwnerComponent().getModel("i18n").getResourceBundle();
        },

        /**
         * Event handler for navigating back.
         * It there is a history entry we go one step back in the browser history
         * If not, it will replace the current entry of the browser history with the list route.
         * @public
         */
        onNavBack: function () {
            var sPreviousHash = History.getInstance().getPreviousHash();

            if (sPreviousHash !== undefined) {
                // eslint-disable-next-line sap-no-history-manipulation
                history.go(-1);
            } else {
                this.getRouter().navTo("list", {}, true);
            }
        },

        /*
        * To get Data from OData service url based on different Entity Set 
        */
        getODataModelResponse: function (oModel, sPath, urlParam, filter) {
            return new Promise(function (resolve, reject) {
                oModel.read(sPath, {
                    filters: [filter],
                    urlParameters: urlParam,
                    success: function (results) {
                        resolve(results);
                    },
                    error: function (error) {
                        reject(error);
                    }
                });
            });
        },

        showMessage: function (msgType, message) {
            switch (msgType) {
                case 'Alert':
                    MessageBox.alert(message);
                    break;
                case 'Warning':
                    MessageBox.warning(message);
                    break;
                case 'Error':
                    MessageBox.error(message);
                    break;
                case 'Show':
                    MessageBox.show(message);
                    break;
                default:
                    break;
            }
        },

        /**
         * This event adds event to mousewheel so that when scrolled on input field,
         * the numbers dont change.
         * @param {*} idOfInputField
         */
        disableScrollInInputFields: function (sIdOfInputField) {
            const oInput = this.byId(sIdOfInputField);
            oInput.attachBrowserEvent("mousewheel", function (oEvent) {
                oEvent.preventDefault();
            });
        },

        addStyleClass: function (oControlRef) {
            oControlRef.addStyleClass("input_css");
            oControlRef.setValueState(sap.ui.core.ValueState.None);
        },

        removeStyleClassAndSetErrorState: function (oControlRef, sValueStateText) {
            oControlRef.removeStyleClass("input_css");
            oControlRef.setValueState(sap.ui.core.ValueState.Error);
            oControlRef.setValueStateText(sValueStateText);
        },

    });

});