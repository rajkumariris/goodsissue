sap.ui.define([
    "sap/ui/base/Object",
    "sap/m/MessageBox"
], function (Object, MessageBox) {
    "use strict";
    return Object.extend("com.wel.issuetoworkorder.utils.MessageController", {
        /**
         * Parse response object and show all errors in dialog
         * @public
         */
        handle: function (response, bCompact, resourceModel) {
            if (response.responseText) {

                //.getResourceBundle().getText("error.dialog.title");
                var payload = JSON.parse(response.responseText);
                var errorLines = [];
                if (payload.error) {
                    if (payload.error.innererror && payload.error.innererror.errordetails) {
                        //-display multiple messages if exists
                        var errors = payload.error.innererror.errordetails;
                        $.each(errors, function (idx, error) {
                            if (error.message && error.message.length > 0) {
                                errorLines.push(error.message);
                            }
                        });
                    };
                    if (payload.error.message) {
                        //-display leading message
                        var _self = this;
                        var msgText = payload.error.message.value;
                        var dialogHeader = "Error";
                        this.showFormattedTextInfo(dialogHeader, msgText, errorLines, bCompact);
                    }
                }
            }
        },

        showFormattedTextInfo: function (header, msgText, errorLines, bCompact) {
            if (errorLines && errorLines.length > 1) {
                var details = "<ul>";
                $.each(errorLines, function (idx, line) {
                    details = details + '<li>' + line + '</li>';
                });
                details = details + '</ul>';

                MessageBox.show(msgText, {
                    icon: MessageBox.Icon.ERROR,
                    title: header,
                    actions: [sap.m.MessageBox.Action.CLOSE],
                    details: details,
                    styleClass: bCompact ? "sapUiSizeCompact" : ""
                });
            } else {
                MessageBox.show(msgText, {
                    icon: MessageBox.Icon.ERROR,
                    title: header,
                    actions: [sap.m.MessageBox.Action.CLOSE],
                    styleClass: bCompact ? "sapUiSizeCompact" : ""
                });
            }
        }
    });
});