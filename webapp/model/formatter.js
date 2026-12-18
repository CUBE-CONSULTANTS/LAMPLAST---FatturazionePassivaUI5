sap.ui.define([], function () {
    "use strict";
    return {
        statusState: function (sEsito) {
            if (!sEsito) return "None";
            sEsito = sEsito.toLowerCase();

            if (sEsito.includes("processato")) return "Success";
            if (sEsito.includes("errore")) return "Error";
            if (sEsito.includes("da processare")) return "Warning";
            return "None";
        },

        statusIcon: function (sEsito) {
            if (!sEsito) return "sap-icon://question-mark";
            sEsito = sEsito.toLowerCase();

            if (sEsito.includes("processato")) return "sap-icon://accept";
            if (sEsito.includes("errore")) return "sap-icon://error";
            if (sEsito.includes("da processare")) return "sap-icon://pending";
            return "sap-icon://question-mark";
        },


        formatDate: function (sDate) {
            if (!sDate) return "";
            const oDate = new Date(sDate);
            const oFormat = sap.ui.core.format.DateFormat.getDateInstance({ pattern: "dd/MM/yyyy" });
            return oFormat.format(oDate);
        },

        allegatoText: function (sValue) {
            switch (sValue) {
                case "0":
                    return "Nessuno";
                case "1":
                    return "PDF singolo";
                case "2":
                    return "PDF multiplo";
                case "3":
                    return "Allegato singolo";
                case "4":
                    return "Allegati multipli";
                default:
                    return "";
            }
        },
        supplierStatusIconSrc: function (sValue) {
            switch (sValue) {
                case "0": return "sap-icon://employee-rejections";
                case "1": return "sap-icon://person-placeholder";
                case "2": return "sap-icon://group";
                default: return "";
            }
        },

        supplierStatusTooltip: function (sValue) {
            switch (sValue) {
                case "0": return "Nessun fornitore";
                case "1": return "Fornitore trovato";
                case "2": return "Più fornitori";
                default: return "";
            }
        },
        formatCurrency: function (v) {
            return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" })
                .format(Number(v) || 0);
        },
        _formatDdtDate: function (vDate) {
            if (!vDate) { return ''; }
            const oDate = vDate instanceof Date ? vDate : new Date(vDate);
            if (isNaN(oDate.getTime())) { return ''; }
            const yyyy = oDate.getFullYear();
            const mm = String(oDate.getMonth() + 1).padStart(2, '0');
            const dd = String(oDate.getDate()).padStart(2, '0');
            return `${yyyy}${mm}${dd}`;
        },
        _parseDate: function (vDate, bLocal) {
            if (vDate === null || vDate === undefined || vDate === "") { return null; }
            let y, m, d, p;

            if (vDate instanceof Date) {
                if (isNaN(vDate.getTime())) { return null; }
                y = bLocal ? vDate.getFullYear() : vDate.getUTCFullYear();
                m = (bLocal ? vDate.getMonth() : vDate.getUTCMonth()) + 1;
                d = bLocal ? vDate.getDate() : vDate.getUTCDate();
                return { y, m, d };
            }

            const s = String(vDate).trim();

            if (/^\/Date\(-?\d+\)\/$/.test(s)) {
                return this._parseDate(new Date(parseInt(s.match(/-?\d+/)[0], 10)), false);
            }
            if (/^\d{8}$/.test(s)) {
                y = +s.slice(0, 4); m = +s.slice(4, 6); d = +s.slice(6, 8);
            } else if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
                p = s.slice(0, 10).split("-");
                y = +p[0]; m = +p[1]; d = +p[2];
            } else if (/^\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4}$/.test(s)) {
                p = s.split(/[\/.\-]/);
                d = +p[0]; m = +p[1]; y = +p[2];
            } else {
                return null;
            }

            const o = new Date(Date.UTC(y, m - 1, d));
            if (o.getUTCFullYear() !== y || o.getUTCMonth() !== m - 1 || o.getUTCDate() !== d) {
                return null;
            }
            return { y, m, d };
        },

        
        _toEdmDate: function (vDate, bLocal) {
            const o = this._parseDate(vDate, bLocal);
            return o ? new Date(Date.UTC(o.y, o.m - 1, o.d)) : null;
        },
    };
});