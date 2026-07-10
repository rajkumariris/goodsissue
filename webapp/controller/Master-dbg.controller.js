sap.ui.define([
    "./BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/Sorter",
    "sap/ui/model/FilterOperator",
    "sap/ui/Device",
    "sap/ui/core/Fragment",
    "../model/formatter"
], function (BaseController, JSONModel, Filter, Sorter, FilterOperator, Device, Fragment, formatter) {
    "use strict";

    return BaseController.extend("com.wel.issuetoworkorder.controller.Master", {

        formatter: formatter,

        /* =========================================================== */
        /* lifecycle methods                                           */
        /* =========================================================== */

        /**
         * Called when the list controller is instantiated. It sets up the event handling for the list/detail communication and other lifecycle tasks.
         * @public
         */
        onInit: function () {
            // Control state model
            var oList = this.byId("workOrderList"),
                oViewModel = this._createViewModel(),

                // Put down list's original value for busy indicator delay,
                // so it can be restored later on. Busy handling on the list is
                // taken care of by the list itself.

                iOriginalBusyDelay = oList.getBusyIndicatorDelay();
            this._isNavigatedFromDetailPage = false;

            //Sorting master page
            this._bDescendingSort = false;

            this._oList = oList;
            // keeps the filter and search state
            this._oListFilterState = {
                aFilter: [],
                aSearch: []
            };

            this.setModel(oViewModel, "listView");

            this.getRouter().getRoute("master").attachPatternMatched(this._onMasterMatched, this);
            this.getRouter().attachBypassed(this.onBypassed, this);
        },

        _onMasterMatched: function () {

            if (!this._isNavigatedFromDetailPage) {

                var busy = new sap.m.BusyDialog();
                busy.open();

                //Set the layout property of the FCL control to 'OneColumn'
                this.getModel("appView").setProperty("/layout", "OneColumn");

                let that = this;

                let oModel = this.getOwnerComponent().getModel();
                let sPath = "/WorkOrderSet";

                let actionFilter = [];
                actionFilter.push(new Filter("Action", FilterOperator.EQ, "RESERV"));
                const urlParam = "";
                const filter = actionFilter;

                //make a call to OData service for WorkOrderSet entity
                this.getODataModelResponse(oModel, sPath, urlParam, filter)
                    .then(function (data) {

                        //We will get results for both Work Order Reservation and Adhoc 
                        // console.log("RESULT DATA FOR WORK ORDER >>> ", data);

                        let woResModel = new JSONModel({ result: data.results });
                        that.oView.setModel(woResModel, 'WorkOrderSetJSON');

                        busy.close();
                    })
                    .catch(function (error) {
                        // console.log("On Error >> ", error);
                        let errMsg = JSON.parse(error.responseText).error.message.value;
                        sap.m.MessageBox.error(errMsg);
                        busy.close();
                    })

            } else {
                // console.log("Visited second Time");

                //restore the state of the list. sorting and filter.
                let oWorkOrderTable = this.getView().byId("workOrderList");
                let aSorters = this._oListFilterState.aSort;
                let oBinding = oWorkOrderTable.getBinding("items");
                oBinding.sort(aSorters);
                this.getModel("appView").setProperty("/layout", "OneColumn");
                oWorkOrderTable.removeSelections(true);
            }

        },

        //SORT WORK OREDR ISSUE BASED ON ORDER NUMBER
        onSortOrderNumber: function () {

            this._bDescendingSort = !this._bDescendingSort;
            var oBinding = this.oView.byId("workOrderList").getBinding("items"),
                oSorter = new Sorter("OrderNo", this._bDescendingSort);

            oBinding.sort(oSorter);
        },

        /* =========================================================== */
        /* event handlers                                              */
        /* =========================================================== */

        /**
         * After list data is available, this handler method updates the
         * list counter
         * @param {sap.ui.base.Event} oEvent the update finished event
         * @public
         */
        onUpdateFinished: function (oEvent) {
            // update the list object counter after new data is loaded
            this._updateListItemCount(oEvent.getParameter("total"));
        },

        /**
        * Sets the item count on the list header
        * @param {integer} iTotalItems the total number of items in the list
        * @private
        */
        _updateListItemCount: function (iTotalItems) {
            var sTitle;
            // only update the counter if the length is final
            if (this._oList.getBinding("items").isLengthFinal()) {
                sTitle = this.getResourceBundle().getText("XLBL_WORK_ORDER_TITLE", [iTotalItems]);
                this.getModel("listView").setProperty("/title", sTitle);
            }
        },

        /**
         * Event handler for the list search field. Applies current
         * filter value and triggers a new search. If the search field's
         * 'refresh' button has been pressed, no new search is triggered
         * and the list binding is refresh instead.
         * @param {sap.ui.base.Event} oEvent the search event
         * @public
         */
        onWorkOrderSearch: function (oEvent) {
            //get entered value from searchfield
            let sSearchQuery = oEvent.getParameter("newValue");

            let aFilters, oFilter, oBinding;

            if (sSearchQuery && sSearchQuery.length > 0) {

                // add filters for search
                aFilters = [];
                if (sSearchQuery && sSearchQuery.length > 0) {
                    aFilters.push(new Filter("OrderNo", FilterOperator.Contains, sSearchQuery));
                    aFilters.push(new Filter("OrderDesc", FilterOperator.Contains, sSearchQuery));
                    aFilters.push(new Filter("PickListStr", FilterOperator.Contains, sSearchQuery)); // filter for picklist.
                    oFilter = new Filter({ filters: aFilters, and: false });
                } else {
                    oFilter = null;
                }
            }

            // update list binding
            oBinding = oEvent.getSource().getParent().getParent().getBinding("items");
            oBinding.filter(oFilter, "Application");

        },

        /**
         * Event handler for the list selection event
         * @param {sap.ui.base.Event} oEvent the list selectionChange event
         * @public
         */
        onSelectionChange: function (oEvent) {
            var oList = oEvent.getSource(),
                bSelected = oEvent.getParameter("selected");

            // skip navigation when deselecting an item in multi selection mode
            if (!(oList.getMode() === "MultiSelect" && !bSelected)) {
                // get the list item, either from the listItem parameter or from the event's source itself (will depend on the device-dependent mode).
                this._navigateToDetailPage(oEvent.getParameter("listItem") || oEvent.getSource());
            }
        },

        /**
         * Event handler for the bypassed event, which is fired when no routing pattern matched.
         * If there was an object selected in the list, that selection is removed.
         * @public
         */
        onBypassed: function () {
            this._oList.removeSelections(true);
        },

        /* =========================================================== */
        /* begin: internal methods                                     */
        /* =========================================================== */


        _createViewModel: function () {
            return new JSONModel({
                isFilterBarVisible: false,
                filterBarLabel: "",
                delay: 0,
                title: this.getResourceBundle().getText("XLBL_WORK_ORDER_TITLE", [0]),
                noDataText: this.getResourceBundle().getText("XLBL_WO_NO_DATA"),
                sortBy: "OrderNo",
                groupBy: "None"
            });
        },

        /**
         * Shows the selected item on the detail page
         * On phones a additional history entry is created
         * @param {sap.m.ObjectListItem} oItem selected Item
         * @private
         */
        _navigateToDetailPage: function (oItem) {

            var bReplace = !Device.system.phone;
            // set the layout property of FCL control to show two columns
            this.getModel("appView").setProperty("/layout", "TwoColumnsMidExpanded");
            let orderNo = oItem.getProperty("number");

            this.getRouter().navTo("object", {
                workOrderNo: orderNo
            }, bReplace);
            this._isNavigatedFromDetailPage = true;
        },

        /**
         * Event handler for refresh event. Keeps filter, sort
         * and group settings and refreshes the list binding.
         * @public
         */
        onRefresh: function () {
            this._oList.getBinding("items").refresh();
        },

        /**
         * Event handler for the filter, sort and group buttons to open the ViewSettingsDialog.
         * @param {sap.ui.base.Event} oEvent the button press event
         * @public
         */
        onOpenViewSettings: function (oEvent) {
            var sDialogTab = "filter";
            if (oEvent.getSource() instanceof sap.m.Button) {
                var sButtonId = oEvent.getSource().getId();
                if (sButtonId.match("sort")) {
                    sDialogTab = "sort";
                } else if (sButtonId.match("group")) {
                    sDialogTab = "group";
                }
            }
            // load asynchronous XML fragment
            if (!this.byId("viewSettingsDialog")) {
                Fragment.load({
                    id: this.getView().getId(),
                    name: "com.wel.issuetoworkorder.view.ViewSettingsDialog",
                    controller: this
                }).then(function (oDialog) {
                    // connect dialog to the root view of this component (models, lifecycle)
                    this.getView().addDependent(oDialog);
                    oDialog.addStyleClass(this.getOwnerComponent().getContentDensityClass());
                    oDialog.open(sDialogTab);
                }.bind(this));
            } else {
                this.byId("viewSettingsDialog").open(sDialogTab);
            }
        },

        /**
         * Event handler called when ViewSettingsDialog has been confirmed, i.e.
         * has been closed with 'OK'. In the case, the currently chosen filters, sorters or groupers
         * are applied to the list, which can also mean that they
         * are removed from the list, in case they are
         * removed in the ViewSettingsDialog.
         * @param {sap.ui.base.Event} oEvent the confirm event
         * @public
         */
        onConfirmViewSettingsDialog: function (oEvent) {

            this._applySortGroup(oEvent);
        },

        /**
         * Apply the chosen sorter and grouper to the list
         * @param {sap.ui.base.Event} oEvent the confirm event
         * @private
         */
        _applySortGroup: function (oEvent) {
            var mParams = oEvent.getParameters(),
                sPath,
                bDescending,
                aSorters = [];

            sPath = mParams.sortItem.getKey();
            bDescending = mParams.sortDescending;
            aSorters.push(new Sorter(sPath, bDescending));
            this._oList.getBinding("items").sort(aSorters);
        },

        /**
        * Event handler for navigating back.
        * We navigate back in the browser history
        * @public
        */
        // onNavBack: function () {
        //     // eslint-disable-next-line sap-no-history-manipulation
        //     history.go(-1);
        // },


    });

});