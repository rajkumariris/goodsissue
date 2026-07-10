sap.ui.define(
  [
    "./BaseController",
    "sap/ui/model/json/JSONModel",
    "../model/formatter",
    "sap/m/library",
    "sap/ui/model/Filter",
    "sap/ui/model/Sorter",
    "sap/m/MessageBox",
    "sap/ui/Device",
    "sap/ui/model/FilterOperator",
    "../utils/MessageController",
  ],
  function (
    BaseController,
    JSONModel,
    formatter,
    mobileLibrary,
    Filter,
    Sorter,
    FilterOperator,
    MessageBox,
    Device,
    MessageController
  ) {
    "use strict";

    // shortcut for sap.m.URLHelper
    var URLHelper = mobileLibrary.URLHelper;

    return BaseController.extend("com.wel.issuetoworkorder.controller.Detail", {
      formatter: formatter,

      /* =========================================================== */
      /* lifecycle methods                                           */
      /* =========================================================== */

      onInit: function () {
        // Model used to manipulate control states. The chosen values make sure,
        // detail page is busy indication immediately so there is no break in
        // between the busy indication for loading the view's meta data
        var oViewModel = new JSONModel({
          busy: false,
          delay: 0,
          lineItemListTitle: this.getResourceBundle().getText("XLBL_WO_ITEM_HEADER"),
        });

        this._isNavigatingFromBatch = false;

        this._isNavigatingFromMasterPage = false;

        this.getRouter().getRoute("object").attachPatternMatched(this._onObjectMatched, this);

        this.setModel(oViewModel, "detailView");

        // this.getOwnerComponent().getModel().metadataLoaded().then(this._onMetadataLoaded.bind(this));
      },

      onAfterRendering: function () {
        this.disableScrollInInputFields("id_postingQty");
      },

      /* =========================================================== */
      /* begin: internal methods                                     */
      /* =========================================================== */

      /**
       * Binds the view to the object path and expands the aggregated line items.
       * @function
       * @param {sap.ui.base.Event} oEvent pattern match event in route 'object'
       * @private
       */
      _onObjectMatched: function (oEvent) {
        // console.log("_isNavigatingFromBatch : ", this._isNavigatingFromBatch);
        // console.log("_isNavigatingFromMasterPage :", this._isNavigatingFromMasterPage);

        if (!this._isNavigatingFromBatch) {
          var busy = new sap.m.BusyDialog();
          busy.open();

          this.getModel("appView").setProperty("/layout", "TwoColumnsMidExpanded");

          this._clearDataFromControls();

          //GET DATA FROM NAVIGATION PARAMETER
          let oModel = this.getView().getModel();
          let woNumber = oEvent.getParameter("arguments").workOrderNo;
          let sPath = "/WorkOrderSet('" + woNumber + "')";

          //TO EXPAND DATA FROM WORK ORED RES NAV ITEMS FOR PARTICULAR WORK ORDER SET
          const urlParam = {
            $expand: "WorkOrderReservationNav",
          };

          const filter = [];

          let that = this;

          //Calling OData service to get data for particular work order number
          this.getODataModelResponse(oModel, sPath, urlParam, filter)
            .then(function (results) {
              //   console.log(results);
              that._createCustomDataModel(results);
              that._setHeaderValue(results);
              busy.close();
            })
            .catch(function (error) {
              // console.log("ERROR >>", error);
              busy.close();
              let errMsg = JSON.parse(error.responseText).error.message.value;
              sap.m.MessageBox.error(errMsg);
            });
        } else {
          this._isNavigatingFromBatch = false;

          // console.log("Navigating from batch screen !!!!");
          this._enablePostingQty();

          this.getModel("appView").setProperty("/layout", "TwoColumnsMidExpanded");
        }
      },

      /*
       * CHANGE POSTING QUANTITY FORMAT TO SHOW IN TABLE
       */
      _formatPostingQtyValue: function (postQty) {
        if (parseInt(postQty.Postingquantity) === 0) return "";
        else return parseInt(postQty.Postingquantity);
      },

      /*
       * Creating model for WorkOrderSet Header and WorkOrderItems
       */
      _createCustomDataModel: function (results) {
        // console.log("DATA WITH WORK ORDER HEADER AND ITS ITEMS ", results);

        //SETTING WORK ORDER MODEL FOR DETAIL PAGE HEADER
        let woHeaderModel = new JSONModel(results);
        this.getView().setModel(woHeaderModel, "woHeaderJSON");

        // STORE WORK ORDER RESERVATION ITEM
        let resultedArray = results.WorkOrderReservationNav.results;

        let aWOItems = [];

        resultedArray.forEach((element) => {
          element.Postingquantity = this._formatPostingQtyValue(element);

          let splitItemLen = this._prepareDataForSplitItems(element, resultedArray);

          if (element.Itemno === element.Subitemno) {
            switch (element.ItemType) {
              case "BATCH":
                element.isShowInList = true;
                if (element.RequiredQuantity === element.Issuedquantity) {
                  element.ShowBatchFlag = false;
                  element.ShowPostQtyFlag = false;
                  element.ShowActionFlag = false;
                  element.ButtonType = "Transparent";
                } else if (splitItemLen > 1) {
                  element.ShowBatchFlag = true;
                  element.ShowPostQtyFlag = true;
                  element.ShowActionFlag = true;
                  element.ButtonType = "Default";
                } else {
                  element.ShowBatchFlag = true;
                  element.ShowPostQtyFlag = true;
                  element.ShowActionFlag = false;
                  element.ButtonType = "Transparent";
                }
                break;
              case "STOCK":
                element.isShowInList = true;
                if (element.RequiredQuantity === element.Issuedquantity) {
                  element.ShowBatchFlag = false;
                  element.ShowPostQtyFlag = false;
                  element.ShowActionFlag = false;
                  element.ButtonType = "Transparent";
                } else if (splitItemLen > 1) {
                  element.ShowActionFlag = true;
                  element.ShowBatchFlag = false;
                  element.ShowPostQtyFlag = true;
                  element.ButtonType = "Default";
                } else {
                  element.ShowActionFlag = false;
                  element.ShowBatchFlag = false;
                  element.ShowPostQtyFlag = true;
                  element.ButtonType = "Transparent";
                }
                break;
              case "LABEL":
                element.isShowInList = true;
                if (element.RequiredQuantity === element.Issuedquantity) {
                  element.ShowBatchFlag = false;
                  element.ShowPostQtyFlag = false;
                  element.ShowActionFlag = false;
                  element.ButtonType = "Transparent";
                } else if (splitItemLen > 1) {
                  element.ShowBatchFlag = false;
                  element.ShowPostQtyFlag = false;
                  element.ShowActionFlag = true;
                  element.ButtonType = "Default";
                } else if (!(splitItemLen > 1) && element.Batchno !== "") {
                  element.ShowActionFlag = false;
                  element.ShowBatchFlag = false;
                  element.ShowPostQtyFlag = true;
                  element.ButtonType = "Transparent";
                } else {
                  element.ShowActionFlag = false;
                  element.ShowBatchFlag = true;
                  element.ShowPostQtyFlag = true;
                  element.ButtonType = "Transparent";
                }
                break;
              case "SERIAL":
                if (element.RequiredQuantity === element.Issuedquantity) {
                  element.ShowBatchFlag = false;
                  element.ShowPostQtyFlag = false;
                  element.ShowActionFlag = false;
                  element.ButtonType = "Transparent";
                } else if (element.Batchno !== "") {
                  element.ShowBatchFlag = false;
                } else {
                  element.ShowBatchFlag = true;
                  element.ShowActionFlag = true;
                  element.ShowPostQtyFlag = true;
                  element.ButtonType = "Default";
                }
                break;
            }
            //Add unique recipient in recipientListStr
            element.RecipientListStr = this._removeDuplicateRecipient(element.RecipientListStr);
            aWOItems.push(element);
          }
        });

        // TO CHECK GLOBAL MODEL USING ALL WORK ITEM NAV
        let aAllResNavItems = this._updateDetailModelBasedOnSplit(resultedArray, aWOItems);

        let gSplitDataModel = new JSONModel({ result: [] });
        this.getOwnerComponent().setModel(gSplitDataModel, "globalSplitItemModel");

        gSplitDataModel = new JSONModel({ result: aAllResNavItems });
        this.getOwnerComponent().setModel(gSplitDataModel, "globalSplitItemModel");
        console.log("Details >> ", aAllResNavItems);
      },

      _removeDuplicateRecipient: function (recipientList) {
        let uniqueRecipient = "";
        if (recipientList !== "") {
          let aRecipient = recipientList.split(", ");
          uniqueRecipient = [...new Set(aRecipient)].join(", ");
        }
        return uniqueRecipient;
      },

      _updateDetailModelBasedOnSplit: function (resultedArray, aWOItems) {
        let allData = aWOItems;

        let aSplitHeader = [];

        // NOT SHOWING BELOW DATA IN DETAIL PAGE
        resultedArray.forEach((headerItem) => {
          if (headerItem.Itemno === headerItem.Subitemno && headerItem.IsSplit === "X") {
            aSplitHeader.push(headerItem);
          }
        });

        let aSplitItemData = [];
        aSplitHeader.forEach((headerItem) => {
          resultedArray.forEach((item) => {
            if (headerItem.Itemno === item.Subitemno && item.IsSplit !== "X") {
              item.isShowInList = false;
              aSplitItemData.push(item);
              allData.push(item);
            }
          });
        });

        // console.log("Array containing only split items >>", aSplitItemData);
        // console.log("Array containing only split items not header count :::", aSplitItemData.length);
        // console.log("DATA WITH BOTH SPLIT AND HEADER >>> ", allData, allData.length);

        return allData;
      },

      _setHeaderValue: function (data) {
        //get id for order Desc, orderno, requestor, status
        let orderDesc = this.oView.byId("idOrderDesc");
        let orderNo = this.oView.byId("idOrderNo");
        let requestor = this.oView.byId("id_Requestor");
        let status = this.oView.byId("idStatus");

        //Getting data from i18n. properties model
        let oResourceBundle = this.getResourceBundle();
        let detailHeaderTitle = oResourceBundle.getText("XLBL_DETAIL_HEADER_TITLE");
        let detailTitle = detailHeaderTitle.replace(detailHeaderTitle, data.OrderDesc);

        //get text from i18n.properties and bind to Work Order Item Table Title
        // let woItemLen = data.WorkOrderReservationNav.results.length;
        // this.getView().byId("woItemTitle").setText(oResourceBundle.getText("XLBL_WO_ITEM_TITLE") + " (" + woItemLen + ")");

        //set value for order desc, order no, requestor, status from OData
        orderDesc.setText(detailTitle);
        orderNo.setText(data.OrderNo);
        requestor.setText(data.Requestor);
        status.setText(data.OrderStatusDesc);

        //status color code for order number and status
        if (data.OrderStatus === "REL") {
          orderNo.removeStyleClass("inProgressStatusColor");
          status.removeStyleClass("inProgressStatusColor");

          orderNo.addStyleClass("approvedStatusColor");
          status.addStyleClass("approvedStatusColor");
        } else {
          orderNo.removeStyleClass("approvedStatusColor");
          status.removeStyleClass("approvedStatusColor");

          orderNo.addStyleClass("inProgressStatusColor");
          status.addStyleClass("inProgressStatusColor");
        }

        var oPickUserModel = new JSONModel({ result: [] });
        this.oView.setModel(oPickUserModel, "pickUserJSON");

        this._filterTableBasedOnDefaultPickNo(data.DefaultPickNo);

        this._prepareDataForPickUser(data.WorkOrderReservationNav, data.DefaultPickNo);
      },

      _prepareDataForSplitItems: function (element, resultArray) {
        let aSplitItems = [];
        resultArray.forEach((item) => {
          if (
            item.Materialno === element.Materialno &&
            item.Subitemno === element.Subitemno &&
            item.IsSplit !== "X"
          ) {
            aSplitItems.push(item);
          }
        });
        return aSplitItems.length;
      },

      _filterTableBasedOnDefaultPickNo: function (pickNo) {
        // console.log("Default pick number is ", pickNo);

        //get table id and bind data based on filter value
        let idWOItemsTable = this.oView.byId("idWOItemTable");
        let oBinding = idWOItemsTable.getBinding("items");
        let aFilter = new sap.ui.model.Filter({
          path: "Pickno",
          operator: sap.ui.model.FilterOperator.Contains,
          value1: pickNo,
        });
        oBinding.filter(aFilter);

        // let oResourceBundle = this.getResourceBundle();
        // let woItemLen = idWOItemsTable.getItems().length;
        // this.getView().byId("woItemTitle").setText(oResourceBundle.getText("XLBL_WO_ITEM_TITLE") + " (" + woItemLen + ")");
      },

      /*
       * Function to prepare custom data from OData for Pick User Selection Combo Box
       */
      _prepareDataForPickUser: function (data, DefaultPickNo) {
        console.log("prepare data for pick user", data);
        let aWOItems = data.results;

        //To get Unique PickNo and PickUser
        let pickUser = new Map();
        aWOItems.forEach((item) => {
          pickUser.set(item.Pickno, item.PickUser);
        });

        //Create array and pass as key/value pair
        let aPickNo = [];
        for (const [key, value] of pickUser.entries()) {
          aPickNo.push({ pickUser: value, pickNo: key });
        }
        // console.log("Unique Pick USER and PICK NUMBER >> ", aPickNo);

        if (aPickNo.length > 0) {
          this.getView().byId("id_pickUserCombo").setEnabled(true);

          //   var defaultPickNo = aPickNo[0].pickNo;
          this.getView().byId("id_pickUserCombo").setSelectedKey(DefaultPickNo);

          //Creating JSONModel for Pick User Model
          var oPickUserModel = new JSONModel({ result: aPickNo });
          this.oView.setModel(oPickUserModel, "pickUserJSON");
        } else {
          this.getView().byId("id_pickUserCombo").setEnabled(false);
        }
      },

      onChangeOfPostingQty: function (oEvent) {
        let rowIndex = oEvent
          .getSource()
          .getBindingContext("globalSplitItemModel")
          .getPath()
          .split("/")[2];
        let tableData = this.getView().getModel("globalSplitItemModel").getProperty("/").result[
          parseInt(rowIndex)
        ];
        let isSplit = tableData.IsSplit;
        const materialGroup = tableData.MaterialGroup;

        //To Chnage SERIAL BUTTON TO RED
        let selectedRowPostQty = parseInt(oEvent.getParameter("value"));

        this.getView().byId("id_postingQty").setValueState();
        var oRow = oEvent.oSource.getParent();
        var aCells = oRow.getCells();
        let labelType = aCells[10].getText();

        switch (labelType) {
          case "BATCH":
            if (isSplit === "X") {
              // console.log("split x and material group is ", materialGroup);
              let batchId = aCells[9];
              let postCellId = aCells[8];
              // const materialGroup = aCells[5];

              batchId.addStyleClass("input_css");
              batchId.setValueState(sap.ui.core.ValueState.None);

              let requiredQty = parseInt(aCells[6].getText());
              // let issuedQty = parseInt(aCells[4].getText());
              // let resQty = requiredQty - issuedQty;
              let resQty = requiredQty;
              let postingQty = parseInt(postCellId.getValue());

              if (postingQty !== 0 || !isNaN(postingQty)) {
                aCells[10].setEnabled(false);
              }

              if (batchId.getValue().length !== 0 && postingQty !== 0 && !isNaN(postingQty)) {
                aCells[10].setEnabled(false);
              }

              if (postingQty === resQty) {
                if (batchId.getValue().length === 0) aCells[10].setEnabled(false);
                else aCells[10].setEnabled(true);

                postCellId.addStyleClass("input_css");
                postCellId.setValueState(sap.ui.core.ValueState.None);

                aCells[9].removeStyleClass("input_css");
                aCells[9].setValueState(sap.ui.core.ValueState.Error);
                aCells[9].setValueStateText("Batch is mandatory.");
              } else {
                aCells[10].setEnabled(false);
              }

              if (!isNaN(postingQty) && postingQty !== 0) {
                //only if MaterialGroup is DC002 ignore prostingQty > resQty condition.
                // --- condition start
                if (postingQty > resQty && materialGroup !== "DC002") {
                  postCellId.removeStyleClass("input_css");
                  postCellId.setValueState(sap.ui.core.ValueState.Error);
                  postCellId.setValueStateText("Cannot exceed required quantity.");
                } else {
                  if (postingQty < 0) {
                    postCellId.removeStyleClass("input_css");
                    postCellId.setValueState(sap.ui.core.ValueState.Error);
                    postCellId.setValueStateText("Invalid quantity.");
                  } else {
                    postCellId.addStyleClass("input_css");
                    postCellId.setValueState(sap.ui.core.ValueState.None);
                  }

                  if (aCells[9].getValue().length !== 0) {
                    aCells[9].addStyleClass("input_css");
                    aCells[9].setValueState(sap.ui.core.ValueState.None);
                  } else {
                    if (postingQty < 0) {
                      aCells[9].addStyleClass("input_css");
                      aCells[9].setValueState(sap.ui.core.ValueState.None);
                    } else {
                      aCells[9].removeStyleClass("input_css");
                      aCells[9].setValueState(sap.ui.core.ValueState.Error);
                      aCells[9].setValueStateText("Batch is mandatory.");
                    }
                  }
                }
                // condition end ---
              } else {
                batchId.addStyleClass("input_css");
                batchId.setValueState(sap.ui.core.ValueState.None);

                if (batchId.getValue().length !== 0) {
                  postCellId.removeStyleClass("input_css");
                  postCellId.setValueState(sap.ui.core.ValueState.Error);
                  postCellId.setValueStateText("Posting quantity is mandatory.");
                } else {
                  postCellId.addStyleClass("input_css");
                  postCellId.setValueState(sap.ui.core.ValueState.None);
                }
              }

              if ((postingQty === 0 || isNaN(postingQty)) && batchId.getValue().length === 0) {
                aCells[10].setEnabled(true);
              } else {
                if ((postingQty === 0 || isNaN(postingQty)) && batchId.getValue().length !== 0)
                  aCells[10].setEnabled(false);
                else if (postingQty < resQty && batchId.getValue().length === 0) {
                  postCellId.removeStyleClass("input_css");
                  postCellId.setValueState(sap.ui.core.ValueState.Error);
                  postCellId.setValueStateText("Posting qty should match req. qty.");
                  aCells[10].setEnabled(false);
                } else if (postingQty < resQty && batchId.getValue().length !== 0) {
                  postCellId.removeStyleClass("input_css");
                  postCellId.setValueState(sap.ui.core.ValueState.Error);
                  postCellId.setValueStateText("Posting qty should match req. qty.");
                  aCells[10].setEnabled(false);
                } else {
                  aCells[10].setEnabled(false);
                }
              }
            } else {
              // console.log("isplit is false material group is ", materialGroup);

              // IF Batch does not contain any split Items
              let batchId = aCells[9];
              let postQtyId = aCells[8];

              let batchLen = aCells[9].getValue().length;
              let postQty = parseInt(aCells[8].getValue());
              let requiredQty = parseInt(aCells[6].getText());
              // let issuedQty = parseInt(aCells[4].getText());

              // let resultedQty = requiredQty - issuedQty;
              let resultedQty = requiredQty;

              if (batchLen !== 0 && (postQty === 0 || isNaN(postQty))) {
                postQtyId.removeStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.Error);
                postQtyId.setValueStateText("Posting quantity is mandatory.");
              } else if (batchLen !== 0 && (postQty !== 0 || !isNaN(postQty))) {
                postQtyId.addStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.None);

                if (postQty < resultedQty) {
                  if (postQty <= 0) {
                    postQtyId.removeStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.Error);
                    postQtyId.setValueStateText("Invalid quantity.");

                    batchId.addStyleClass("input_css");
                    batchId.setValueState(sap.ui.core.ValueState.None);
                  } else {
                    postQtyId.addStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.None);
                  }
                } else if (postQty === resultedQty) {
                  postQtyId.addStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.None);
                } else if (postQty > resultedQty) {
                  //check for material grouop condition
                  if (materialGroup === "DC002") {
                    // don't do anything ignore
                    postQtyId.addStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.None);
                  } else {
                    postQtyId.removeStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.Error);
                    postQtyId.setValueStateText("Cannot exceed required quantity.");
                  }
                }
              } else if ((postQty !== 0 || !isNaN(postQty)) && batchLen === 0) {
                if (postQty < resultedQty) {
                  if (postQty <= 0) {
                    postQtyId.removeStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.Error);
                    postQtyId.setValueStateText("Invalid quantity.");

                    batchId.addStyleClass("input_css");
                    batchId.setValueState(sap.ui.core.ValueState.None);
                  } else {
                    postQtyId.addStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.None);
                  }
                } else if (postQty === resultedQty) {
                  postQtyId.addStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.None);
                } else if (postQty > resultedQty) {
                  postQtyId.removeStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.Error);
                  //check for material grouop condition

                  if (materialGroup === "DC002") {
                    // alert('material group is dc002');
                    // console.log('MATERIAL GROUP NOT DC003');

                    postQtyId.addStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.None);
                  } else {
                    postQtyId.setValueStateText("Cannot exceed required quantity.");
                  }
                }
              }
              if (batchLen === 0 && (postQty !== 0 || !isNaN(postQty))) {
                if (postQty < 0) {
                  batchId.addStyleClass("input_css");
                  batchId.setValueState(sap.ui.core.ValueState.None);
                } else {
                  batchId.removeStyleClass("input_css");
                  batchId.setValueState(sap.ui.core.ValueState.Error);
                  batchId.setValueStateText("Batch is mandatory.");
                }

                // console.log('check material group', materialGroup);
                if (postQty < resultedQty) {
                  if (postQty <= 0) {
                    postQtyId.removeStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.Error);
                    postQtyId.setValueStateText("Invalid quantity.");
                  } else {
                    postQtyId.addStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.None);
                  }
                } else if (postQty === resultedQty) {
                  postQtyId.addStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.None);
                } else if (postQty > resultedQty) {
                  postQtyId.removeStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.Error);
                  //check for material grouop condition

                  if (materialGroup === "DC002") {
                    // alert('material group is dc002');
                    // console.log('MATERIAL GROUP NOT DC003');

                    postQtyId.addStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.None);
                  } else {
                    postQtyId.setValueStateText("Cannot exceed required quantity.");
                  }
                }
              }
              if (batchLen === 0 && (postQty === 0 || isNaN(postQty))) {
                postQtyId.addStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.None);

                batchId.addStyleClass("input_css");
                batchId.setValueState(sap.ui.core.ValueState.None);
              }
            }
            break;
          case "STOCK":
            let postCell = aCells[8];
            let postQty = parseInt(aCells[8].getValue());
            let requiredQty = parseInt(aCells[6].getText());
            // let issuedQty = parseInt(aCells[4].getText());
            // let resQty = requiredQty - issuedQty;
            let resQty = requiredQty;

            if (!isNaN(postQty) && postQty !== 0 && !(postQty < 0)) {
              if (postQty > resQty) {
                postCell.removeStyleClass("input_css");
                postCell.setValueState(sap.ui.core.ValueState.Error);
                postCell.setValueStateText("Cannot exceed required quantity.");
              } else if (postQty === resQty || postQty < resQty) {
                if (isSplit === "X" && postQty < resQty) {
                  postCell.removeStyleClass("input_css");
                  postCell.setValueState(sap.ui.core.ValueState.Error);
                  postCell.setValueStateText("Posting qty should match req. qty.");
                } else {
                  postCell.addStyleClass("input_css");
                  postCell.setValueState(sap.ui.core.ValueState.None);
                }
              }
              aCells[10].setEnabled(false);
            } else {
              if (postQty <= 0) {
                postCell.removeStyleClass("input_css");
                postCell.setValueState(sap.ui.core.ValueState.Error);
                postCell.setValueStateText("Invalid quantity.");
              } else if (isSplit === "X" && (postQty === 0 || isNaN(postQty))) {
                aCells[10].setEnabled(true);
                postCell.addStyleClass("input_css");
                postCell.setValueState(sap.ui.core.ValueState.None);
              } else {
                postCell.addStyleClass("input_css");
                postCell.setValueState(sap.ui.core.ValueState.None);
              }
            }
            break;
          case "LABEL":
            let cellPost = aCells[8];
            let pstQty = parseInt(aCells[8].getValue());
            let reqQty = parseInt(aCells[6].getText());
            // let issdQty = parseInt(aCells[4].getText());
            // let total = reqQty - issdQty;
            let total = reqQty;

            if (!isNaN(pstQty) && pstQty !== 0 && !(pstQty < 0)) {
              if (pstQty > total) {
                cellPost.removeStyleClass("input_css");
                cellPost.setValueState(sap.ui.core.ValueState.Error);
                cellPost.setValueStateText("Cannot exceed required quantity.");
              } else if (pstQty === total || postQty < total) {
                cellPost.addStyleClass("input_css");
                cellPost.setValueState(sap.ui.core.ValueState.None);
              }
            } else {
              if (pstQty <= 0) {
                cellPost.removeStyleClass("input_css");
                cellPost.setValueState(sap.ui.core.ValueState.Error);
                cellPost.setValueStateText("Invalid quantity.");
              } else {
                cellPost.addStyleClass("input_css");
                cellPost.setValueState(sap.ui.core.ValueState.None);
              }
            }
            break;
          case "SERIAL":
            let postCount = parseInt(aCells[8].getValue());
            // let issueQtyCount = parseInt(aCells[4].getText());
            let reqQtyCount = parseInt(aCells[6].getText());
            if (postCount > reqQtyCount) {
              aCells[8].removeStyleClass("input_css");
              aCells[8].setValueState(sap.ui.core.ValueState.Error);
              aCells[8].setValueStateText("Cannot exceed required quantity.");
            } else if (postCount <= 0) {
              aCells[8].removeStyleClass("input_css");
              aCells[8].setValueState(sap.ui.core.ValueState.Error);
              aCells[8].setValueStateText("Invalid quantity.");
            } else {
              aCells[8].addStyleClass("input_css");
              aCells[8].setValueState(sap.ui.core.ValueState.None);
            }
            this._validateSerialActionButton(tableData, selectedRowPostQty);
            break;
        }
      },

      _validateSerialActionButton: function (oCurrentRow, oPostingQty) {
        let oGlobalModel = this.getView().getModel("globalSplitItemModel");
        let aSplitItems = oGlobalModel.getProperty("/result");

        if (!isNaN(oPostingQty) && oPostingQty > 0) {
          aSplitItems.map((item) => {
            if (item.ItemType === "SERIAL" && oCurrentRow.Itemno === item.Itemno) {
              item.ButtonType = "Reject";
              item.SerialEnd = "";
              item.SerialStart = "";
              item.SerialPrefix = "";
              item.SerialSuffix = "";
              item.SerialStartCntr = null;
            }
          });
          oGlobalModel.setProperty("/result", aSplitItems);
        } else {
          aSplitItems.map((item) => {
            if (item.ItemType === "SERIAL" && oCurrentRow.Itemno === item.Itemno) {
              item.ButtonType = "Default";
            }
          });
          oGlobalModel.setProperty("/result", aSplitItems);
        }
      },

      onChangeOfBatchValue: function (oEvent) {
        var oRow = oEvent.oSource.getParent();
        var aCells = oRow.getCells();
        let batchId = aCells[9];
        let postQtyId = aCells[8];
        let labelType = aCells[10].getText();
        let actionBtnRef = aCells[10];
        // let issueQty = parseInt(aCells[4].getText());
        let reqQty = parseInt(aCells[6].getText());
        let totQty = reqQty;

        let rowIndex = oEvent
          .getSource()
          .getBindingContext("globalSplitItemModel")
          .getPath()
          .split("/")[2];
        let tableData = this.getView().getModel("globalSplitItemModel").getProperty("/").result[
          parseInt(rowIndex)
        ];
        let isSplit = tableData.IsSplit;

        switch (labelType) {
          case "BATCH":
            if (isSplit === "X") {
              if (batchId.getValue().length !== 0) {
                batchId.addStyleClass("input_css");
                batchId.setValueState(sap.ui.core.ValueState.None);
                actionBtnRef.setEnabled(false);

                if (!isNaN(parseInt(postQtyId.getValue()))) {
                  if (parseInt(postQtyId.getValue()) !== 0) {
                    if (parseInt(postQtyId.getValue()) < totQty) {
                      postQtyId.removeStyleClass("input_css");
                      postQtyId.setValueState(sap.ui.core.ValueState.Error);
                      postQtyId.setValueStateText("Posting qty should match req. qty.");
                      actionBtnRef.setEnabled(false);
                    } else if (parseInt(postQtyId.getValue()) > totQty) {
                      postQtyId.removeStyleClass("input_css");
                      postQtyId.setValueState(sap.ui.core.ValueState.Error);
                      postQtyId.setValueStateText("Cannot exceed req. qty.");
                      actionBtnRef.setEnabled(false);
                    } else {
                      postQtyId.addStyleClass("input_css");
                      postQtyId.setValueState(sap.ui.core.ValueState.None);
                    }
                  } else {
                    postQtyId.removeStyleClass("input_css");
                    postQtyId.setValueState(sap.ui.core.ValueState.Error);
                    postQtyId.setValueStateText("Posting quantity is mandatory.");
                  }
                } else {
                  postQtyId.removeStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.Error);
                  postQtyId.setValueStateText("Posting quantity is mandatory.");
                }
              } else if (postQtyId.getValue().length !== 0 && batchId.getValue().length === 0) {
                if (parseInt(postQtyId.getValue()) < totQty) {
                  postQtyId.removeStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.Error);
                  postQtyId.setValueStateText("Posting qty should match req. qty.");
                }
                aCells[9].removeStyleClass("input_css");
                aCells[9].setValueState(sap.ui.core.ValueState.Error);
                aCells[9].setValueStateText("Batch is mandatory.");
                actionBtnRef.setEnabled(false);
              } else {
                postQtyId.addStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.None);
              }
              if (postQtyId.getValue().length !== 0 && batchId.getValue().length !== 0) {
                if (parseInt(postQtyId.getValue()) < totQty) {
                  postQtyId.removeStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.Error);
                  postQtyId.setValueStateText("Posting qty should match req. qty.");
                  actionBtnRef.setEnabled(false);
                } else if (parseInt(postQtyId.getValue()) > totQty) {
                  postQtyId.removeStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.Error);
                  postQtyId.setValueStateText("Cannot exceed req. qty.");
                  actionBtnRef.setEnabled(false);
                } else {
                  postQtyId.addStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.None);
                }
              }

              if (
                batchId.getValue().length !== 0 &&
                (parseInt(postQtyId.getValue()) === 0 || isNaN(parseInt(postQtyId.getValue())))
              ) {
                postQtyId.removeStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.Error);
                postQtyId.setValueStateText("Posting quantity is mandatory.");
                actionBtnRef.setEnabled(false);
              } else if (
                batchId.getValue().length !== 0 &&
                parseInt(postQtyId.getValue()) < totQty
              ) {
                postQtyId.removeStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.Error);
                postQtyId.setValueStateText("Posting qty should match req. qty.");
                actionBtnRef.setEnabled(false);
              } else {
                if (parseInt(postQtyId.getValue()) < totQty) {
                  postQtyId.removeStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.Error);
                  postQtyId.setValueStateText("Posting qty should match req. qty.");
                  actionBtnRef.setEnabled(false);
                } else if (parseInt(postQtyId.getValue()) > totQty) {
                  postQtyId.removeStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.Error);
                  postQtyId.setValueStateText("Cannot exceed req. qty.");
                  actionBtnRef.setEnabled(false);
                } else {
                  postQtyId.addStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.None);
                }
              }

              if (
                (parseInt(postQtyId.getValue()) === 0 || isNaN(parseInt(postQtyId.getValue()))) &&
                batchId.getValue().length === 0
              ) {
                batchId.addStyleClass("input_css");
                batchId.setValueState(sap.ui.core.ValueState.None);

                postQtyId.addStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.None);
                aCells[10].setEnabled(true);
              } else {
                if (
                  (parseInt(postQtyId.getValue()) === 0 || isNaN(parseInt(postQtyId.getValue()))) &&
                  batchId.getValue().length !== 0
                )
                  aCells[10].setEnabled(false);
                else if (parseInt(postQtyId.getValue()) !== 0 && batchId.getValue().length === 0)
                  aCells[10].setEnabled(false);
                else if (
                  parseInt(postQtyId.getValue()) < totQty &&
                  batchId.getValue().length !== 0
                ) {
                  postQtyId.removeStyleClass("input_css");
                  postQtyId.setValueState(sap.ui.core.ValueState.Error);
                  postQtyId.setValueStateText("Posting qty should match req. qty.");
                  actionBtnRef.setEnabled(false);
                } else if (
                  (parseInt(postQtyId.getValue()) === totQty ||
                    parseInt(postQtyId.getValue()) > totQty ||
                    parseInt(postQtyId.getValue()) < totQty) &&
                  batchId.getValue().length !== 0
                ) {
                  actionBtnRef.setEnabled(false);
                } else {
                  aCells[10].setEnabled(true);
                }
              }
            } else {
              var oRow = oEvent.oSource.getParent();
              let batchId = aCells[9];
              let postQtyId = aCells[8];

              if (
                batchId.getValue().length === 0 &&
                (parseInt(postQtyId.getValue()) === 0 || isNaN(parseInt(postQtyId.getValue())))
              ) {
                postQtyId.addStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.None);

                batchId.addStyleClass("input_css");
                batchId.setValueState(sap.ui.core.ValueState.None);
              } else if (
                batchId.getValue().length !== 0 &&
                (parseInt(postQtyId.getValue()) === 0 || isNaN(parseInt(postQtyId.getValue())))
              ) {
                postQtyId.removeStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.Error);
                postQtyId.setValueStateText("Posting quantity is mandatory.");
              } else if (
                batchId.getValue().length !== 0 &&
                (parseInt(postQtyId.getValue()) !== 0 || !isNaN(parseInt(postQtyId.getValue())))
              ) {
                batchId.addStyleClass("input_css");
                batchId.setValueState(sap.ui.core.ValueState.None);

                postQtyId.addStyleClass("input_css");
                postQtyId.setValueState(sap.ui.core.ValueState.None);
              } else if (
                batchId.getValue().length === 0 &&
                (parseInt(postQtyId.getValue()) !== 0 || !isNaN(parseInt(postQtyId.getValue())))
              ) {
                batchId.removeStyleClass("input_css");
                batchId.setValueState(sap.ui.core.ValueState.Error);
                batchId.setValueStateText("Batch is mandatory.");
              }
            }
        }
      },

      /*
       * Filtering WORK ORDER ITEMS TABLE based on Pick no Using Combo Box
       */
      onChangePickUserSelection: function (oEvent) {
        // get selected key from combo box
        let selectedPickNo = oEvent.getSource().getProperty("selectedKey");

        //get table id and bind data based on filter value
        let idWOItemsTable = this.oView.byId("idWOItemTable");
        let oBinding = idWOItemsTable.getBinding("items");
        let aFilter = new sap.ui.model.Filter({
          path: "Pickno",
          operator: sap.ui.model.FilterOperator.Contains,
          value1: selectedPickNo,
        });
        oBinding.filter(aFilter);

        //Change work order item table header based filtered row
        // let oResourceBundle = this.getResourceBundle();
        // let woItemLen = idWOItemsTable.getItems().length;
        // this.getView().byId("woItemTitle").setText(oResourceBundle.getText("XLBL_WO_ITEM_TITLE") + " (" + woItemLen + ")");
      },

      /*
       * To clear the value inside combobox when navigate to different Work Order
       */
      _clearDataFromControls: function () {
        this.getView().byId("id_pickUserCombo").setSelectedItemId("");
      },

      /*
       * Search Work Order Items Table by Material Number
       */
      onSearchWOItemTable: function (oEvent) {
        //get entered value from searchfield
        let sSearchQuery = oEvent.getParameter("newValue");

        let aFilters, oFilter, oBinding;

        //default sorter..
        var oSorter = new Sorter({
          path: "storageBin",
        });

        if (sSearchQuery && sSearchQuery.length > 0) {
          // add filters for search
          aFilters = [];
          if (sSearchQuery && sSearchQuery.length > 0) {
            aFilters.push(
              new sap.ui.model.Filter({
                path: "Materialno",
                operator: sap.ui.model.FilterOperator.Contains,
                value1: sSearchQuery,
              })
            );
            oFilter = new Filter({ filters: aFilters, and: false }); // OR filter
          } else {
            oFilter = null;
          }
        }

        // update list binding
        oBinding = oEvent.getSource().getParent().getParent().getBinding("items");
        oBinding.filter(oFilter, "Application");
        //retain sort by storage bin
        oBinding.sort(oSorter, "Application");

        //Change work order item table header based filtered row
        // let oResourceBundle = this.getResourceBundle();
        // let woItemLen = this.oView.byId("idWOItemTable").getItems().length;
        // this.getView().byId("woItemTitle").setText(oResourceBundle.getText("XLBL_WO_ITEM_TITLE") + " (" + woItemLen + ")");
      },

      handleActionButtonPress: function (oEvent) {
        let sItemType = oEvent.getSource().getProperty("text");
        if (sItemType === "BATCH" || sItemType === "LABEL" || sItemType === "STOCK") {
          // set the layout property of FCL control to show two columns
          this.getModel("appView").setProperty("/layout", "ThreeColumnsEndExpanded"); //ThreeColumnsEndExpanded //ThreeColumnsMidExpanded

          let workOrderNo = oEvent.getSource().getBindingContext("globalSplitItemModel").getObject()
            .Orderno;
          let subItemno = oEvent.getSource().getBindingContext("globalSplitItemModel").getObject()
            .Subitemno;
          let itemno = oEvent.getSource().getBindingContext("globalSplitItemModel").getObject()
            .Itemno;

          this.getRouter().navTo(
            "batch",
            {
              workOrderNo: workOrderNo,
              subItemNo: subItemno,
              itemNo: itemno,
            },
            true
          );
        } else {
          this._navigateToSerialPage(oEvent);
        }

        this._isNavigatingFromBatch = true;
      },

      _onMetadataLoaded: function () {
        // console.log("on metadata load");
      },

      /**
       * Set the full screen mode to false and navigate to list page
       */
      onCloseDetailPress: function () {
        this.getModel("appView").setProperty("/actionButtonsInfo/midColumn/fullScreen", false);
        // No item should be selected on list after detail page is closed
        // this.getOwnerComponent().oListSelector.clearListListSelection();
        this.getRouter().navTo("master", {}, true);
      },

      /**
       * Toggle between full and non full screen mode.
       */
      toggleFullScreen: function () {
        var bFullScreen = this.getModel("appView").getProperty(
          "/actionButtonsInfo/midColumn/fullScreen"
        );
        this.getModel("appView").setProperty(
          "/actionButtonsInfo/midColumn/fullScreen",
          !bFullScreen
        );
        if (!bFullScreen) {
          // store current layout and go full screen
          this.getModel("appView").setProperty(
            "/previousLayout",
            this.getModel("appView").getProperty("/layout")
          );
          this.getModel("appView").setProperty("/layout", "MidColumnFullScreen");
        } else {
          // reset to previous layout
          this.getModel("appView").setProperty(
            "/layout",
            this.getModel("appView").getProperty("/previousLayout")
          );
        }
      },

      onCancelDetailPage: function () {
        let that = this;
        sap.m.MessageBox.confirm(this.getResourceBundle().getText("XLBL_UNSAVED_DATA"), {
          actions: [sap.m.MessageBox.Action.YES, sap.m.MessageBox.Action.NO],
          onClose: function (oAction) {
            if (oAction === "YES") that.onCloseDetailPress();
          },
        });
      },

      //POSTING WORK ORDER ITEM DATA TO SERVER
      onPostWorkOrder: function () {
        let that = this;

        let globalWorkOrderItemModel = this.getOwnerComponent().getModel("globalSplitItemModel");
        let aWorkOrderItems = globalWorkOrderItemModel.getProperty("/result");

        let postItemCount = 0;

        aWorkOrderItems.forEach((item) => {
          if (parseInt(item.Postingquantity) > 0 && !isNaN(parseInt(item.Postingquantity)))
            postItemCount++;
        });

        if (postItemCount > 0) {
          sap.m.MessageBox.confirm(this.getResourceBundle().getText("XLBL_SAVE_WO"), {
            actions: [sap.m.MessageBox.Action.YES, sap.m.MessageBox.Action.NO],
            onClose: function (oAction) {
              that.onClosePostMessageBox(oAction, that);
            },
          });
        } else {
          sap.m.MessageBox.warning(this.getResourceBundle().getText("XLBL_NO_ITEM_TO_POST"));
        }
      },

      //FUNCTION CALLED WHEN CLICKED ON POST CONFIRMATION ACTION 'YES'
      onClosePostMessageBox: function (oAction, ref) {
        if (oAction === "YES") {
          let that = ref;

          var busy = new sap.m.BusyDialog();
          busy.open();

          //WORK ORDER HEADER DATA TO PREPARE CUSTOM DATA TO POST
          let _woHeaderData = ref.getView().getModel("woHeaderJSON").getProperty("/");
          // console.log("OHeader Data is ", _woHeaderData);

          //GETTING PICK BASED ON COMBOBOX SELECTION
          let pickNoId = this.oView.byId("id_pickUserCombo")._getSelectedItemText().split(" - ");
          let defaultPickNo = pickNoId[0];
          let defaultPickUser = pickNoId[1];

          // create custom data to make a POST call to OData service
          let customWOData = {};
          customWOData.Action = "RESERV";
          customWOData.OrderDesc = _woHeaderData.OrderDesc;
          customWOData.OrderNo = _woHeaderData.OrderNo;
          customWOData.OrderStatus = _woHeaderData.OrderStatus;
          customWOData.OrderStatusDesc = _woHeaderData.OrderStatusDesc;
          customWOData.OrderType = _woHeaderData.OrderType;
          customWOData.OrderTypeDesc = _woHeaderData.OrderTypeDesc;
          customWOData.DefaultPickUser = defaultPickUser;
          customWOData.DefaultPickNo = defaultPickNo;
          customWOData.Requestor = _woHeaderData.Requestor;

          // console.log("CUSTOM DATA >> ", customWOData);

          //GET UPDATED WORK ORDER RES ITEM DATA FROM TABLE
          let oTableRef = this.oView.byId("idWOItemTable").getModel("globalSplitItemModel");
          let aTableItemData = oTableRef.getProperty("/result");

          // console.log("Data GETTING FROM TABLE >>>", aTableItemData);

          //create object containing array in order to call POST function for WorkOrderReservationNav
          //CREATE OBJECT CONTAINING ARRAY IN ORDER TO MAKE POST CALL
          customWOData.WorkOrderReservationNav = {};
          let aWOItemsResult = [];
          let results = [];

          aTableItemData.forEach((item) => {
            var Odata = {};
            Odata.Batchno = item.Batchno;
            // Odata.Confirmflag = item.Confirmflag;
            Odata.IsSplit = item.IsSplit;
            Odata.Issuedquantity = item.Issuedquantity;
            Odata.ItemType = item.ItemType;
            Odata.Itemno = item.Itemno;
            Odata.Materialno = item.Materialno;
            Odata.Orderno = item.Orderno;
            Odata.PickUser = item.PickUser;
            Odata.Pickno = item.Pickno;
            Odata.Plant = item.Plant;
            Odata.Postingquantity =
              item.Postingquantity === "" ? "0.00" : parseFloat(item.Postingquantity).toFixed(2);
            Odata.RequiredQuantity = parseFloat(item.RequiredQuantity).toFixed(2);
            Odata.ReservationItemno = item.ReservationItemno;
            Odata.Reservationno = item.Reservationno;
            Odata.Serialno = item.Serialno;
            Odata.ShortText = item.ShortText;
            Odata.Sloc = item.Sloc;
            Odata.StorageBin = item.StorageBin;
            Odata.Subitemno = item.Subitemno;
            Odata.Uom = item.Uom;
            Odata.IsSmartmeter = item.IsSmartmeter;
            Odata.SerialStart = item.SerialStart;
            Odata.SerialEnd = item.SerialEnd;
            Odata.SerialPrefix = item.SerialPrefix;
            Odata.SerialSuffix = item.SerialSuffix;
            Odata.SerialStartCntr = item.SerialStartCntr;

            if (Odata.ItemType === "SERIAL" && item.WorkOrderSerialNav.hasOwnProperty("result")) {
              Odata.WorkOrderSerialNav = { results: item.WorkOrderSerialNav.result };
            } else {
              Odata.WorkOrderSerialNav = { results };
            }

            aWOItemsResult.push(Odata);
          });

          results = aWOItemsResult;

          customWOData.WorkOrderReservationNav = { results };

          console.log("WORK ORDER RES ITEM NAV CUSTOM DATA TO BE POST ", customWOData);

          var oModel = ref.getOwnerComponent().getModel();

          let _self = ref;

          // MAKE POST CALL TO SERVER
          oModel.create("/WorkOrderSet", customWOData, {
            success: function (data, response) {
              busy.close();
              // console.log("POST CALL DATA >>> ", data);
              // console.log("POST CALL RESPONSE >>> ", response);
              sap.m.MessageBox.success(data.Message, {
                actions: [sap.m.MessageBox.Action.OK],
                onClose: function (oAction) {
                  that.onCloseDetailPress();
                },
              });
            },
            error: function (error) {
              busy.close();
              // console.log("Detail || Something went wrong in post req.", error);
              var bCompact = !!that.getView().$().closest(".sapUiSizeCompact").length;
              new MessageController().handle(error, bCompact);
              // let errMsg = JSON.parse(error.responseText).error.message.value;
              // sap.m.MessageBox.error(errMsg, {
              //     actions: [sap.m.MessageBox.Action.CLOSE]
              // });
            },
          });
        }
      },

      //NAVIGATING TO SERIAL PAGE WHEN CLICK ON SERIAL BUTTON
      _navigateToSerialPage: function (oEvent) {
        let workOrderNo = oEvent.getSource().getBindingContext("globalSplitItemModel").getObject()
          .Orderno;
        let itemno = oEvent.getSource().getBindingContext("globalSplitItemModel").getObject()
          .Itemno;
        let matno = oEvent.getSource().getBindingContext("globalSplitItemModel").getObject()
          .Materialno;
        let count = parseInt(
          oEvent.getSource().getBindingContext("globalSplitItemModel").getObject().Postingquantity
        );

        if (count === 0 || isNaN(count)) {
          sap.m.MessageBox.warning(this.getResourceBundle().getText("XLBL_COUNT_MSG_CNFM"));
        } else {
          this.getModel("appView").setProperty("/layout", "ThreeColumnsEndExpanded"); //ThreeColumnsEndExpanded //ThreeColumnsMidExpanded
          this.getRouter().navTo(
            "serial",
            {
              orderNo: workOrderNo,
              itemNo: itemno,
              materialNo: matno,
            },
            true
          );
          this._disablePostQtyInput();
          this._isNavigatingFromBatch = true;
        }
      },

      _disablePostQtyInput: function () {
        let globalDataModel = this.getOwnerComponent().getModel("globalSplitItemModel");
        let aGlobalNavItems = globalDataModel.getProperty("/result");

        aGlobalNavItems.map((item) => {
          if (item.ItemType === "SERIAL") item.ShowPostQtyFlag = false;
        });
        globalDataModel.setProperty("/result", aGlobalNavItems);
      },

      _enablePostingQty: function () {
        let globalDataModel = this.getOwnerComponent().getModel("globalSplitItemModel");
        let aGlobalNavItems = globalDataModel.getProperty("/result");

        aGlobalNavItems.map((item) => {
          if (item.ItemType === "SERIAL") item.ShowPostQtyFlag = true;
        });
        globalDataModel.setProperty("/result", aGlobalNavItems);
      },
    });
  }
);
