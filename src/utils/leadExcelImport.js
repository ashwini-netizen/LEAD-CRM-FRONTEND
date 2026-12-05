import * as XLSX from 'xlsx';
import { cleanPhoneNumber, stripEmojis, validatePhoneNumber } from './stringUtils.js';

const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

const HEADER_ALIASES = {
    fullName: ['fullname', 'leadname', 'name', 'customername', 'clientname', 'client', 'customer', 'lead'],
    phone: ['phone', 'primaryphone', 'phonenumber', 'mobile', 'mobileno', 'mobilenumber', 'contact', 'contactnumber', 'phoneno'],
    email: ['email', 'emailaddress', 'mail', 'emailid'],
    companyName: ['companyname', 'companytype', 'company', 'organization', 'businessname', 'specificcompanyname'],
    serviceInterested: ['serviceinterested', 'service', 'services', 'requirement', 'interest'],
    address: ['address', 'location', 'city', 'area'],
    status: ['status', 'leadstatus'],
    callNote: ['callnote', 'note', 'notes', 'discussion', 'summary', 'description']
};

const formatCellValue = (val) => {
    if (val === null || val === undefined) return '';
    if (typeof val === 'number') {
        if (!Number.isFinite(val)) return '';
        return Number.isInteger(val)
            ? val.toLocaleString('fullwide', { useGrouping: false })
            : String(val).trim();
    }
    return String(stripEmojis(String(val))).trim();
};

const normalizeHeaderKey = (key) =>
    String(key || '').replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

export const extractLeadFieldsFromExcelRow = (rawRow) => {
    const normalizedMap = new Map();
    Object.entries(rawRow || {}).forEach(([k, v]) => {
        const nk = normalizeHeaderKey(k);
        if (nk && !normalizedMap.has(nk)) {
            normalizedMap.set(nk, formatCellValue(v));
        }
    });

    const getField = (aliases) => {
        for (const alias of aliases) {
            const val = normalizedMap.get(alias);
            if (val !== undefined && val !== '') return val;
        }
        return '';
    };

    return {
        fullName: getField(HEADER_ALIASES.fullName).slice(0, 255),
        phone: getField(HEADER_ALIASES.phone).slice(0, 100),
        email: getField(HEADER_ALIASES.email).slice(0, 150),
        companyName: getField(HEADER_ALIASES.companyName).slice(0, 200),
        serviceInterested: getField(HEADER_ALIASES.serviceInterested) || 'N/A',
        address: getField(HEADER_ALIASES.address).slice(0, 500),
        status: getField(HEADER_ALIASES.status).slice(0, 50),
        callNote: getField(HEADER_ALIASES.callNote)
    };
};

/**
 * Validate and deduplicate parsed Excel rows against existing CRM leads and
 * within the uploaded spreadsheet itself.
 */
export const parseAndValidateExcelLeads = (rawRows, existingLeads = []) => {
    const existingPhones = new Set();
    const existingEmails = new Set();

    (Array.isArray(existingLeads) ? existingLeads : []).forEach((lead) => {
        if (!lead) return;
        const p1 = cleanPhoneNumber(lead.Phone);
        const p2 = cleanPhoneNumber(lead.AlternatePhone);
        if (p1) existingPhones.add(p1);
        if (p2) existingPhones.add(p2);

        const email = String(lead.Email || '').trim().toLowerCase();
        if (email && email !== '-' && email !== 'n/a') {
            existingEmails.add(email);
        }
    });

    const seenPhonesInFile = new Set();
    const seenEmailsInFile = new Set();
    const validLeads = [];
    const duplicateRows = [];
    const invalidRows = [];
    let totalNonEmptyRows = 0;

    (Array.isArray(rawRows) ? rawRows : []).forEach((rawRow, index) => {
        const rowNumber = index + 2; // Excel row index (row 1 is header)
        const row = extractLeadFieldsFromExcelRow(rawRow);
        const hasAnyData = Object.entries(row).some(([k, v]) => {
            if (k === 'serviceInterested' && v === 'N/A') return false;
            return Boolean(v && String(v).trim() !== '');
        });
        if (!hasAnyData) return;

        totalNonEmptyRows += 1;

        if (!row.fullName || row.fullName.length < 2 || /^\d+$/.test(row.fullName)) {
            invalidRows.push({
                rowNumber,
                fullName: row.fullName || '-',
                phone: row.phone || '-',
                reason: 'Valid Lead Name is required (at least 2 characters, cannot be only numbers).'
            });
            return;
        }

        const phoneCheck = validatePhoneNumber(row.phone, 'Phone');
        if (!phoneCheck.isValid) {
            invalidRows.push({
                rowNumber,
                fullName: row.fullName,
                phone: row.phone || '-',
                reason: phoneCheck.message
            });
            return;
        }
        const cleanedPhone = phoneCheck.cleaned;

        let cleanedEmail = '';
        if (row.email && row.email !== '-' && row.email.toLowerCase() !== 'n/a') {
            cleanedEmail = row.email.replace(/\s+/g, '').toLowerCase();
            if (!EMAIL_REGEX.test(cleanedEmail)) {
                invalidRows.push({
                    rowNumber,
                    fullName: row.fullName,
                    phone: cleanedPhone,
                    reason: `Invalid email address "${row.email}".`
                });
                return;
            }
        }

        if (existingPhones.has(cleanedPhone)) {
            duplicateRows.push({
                rowNumber,
                fullName: row.fullName,
                phone: cleanedPhone,
                reason: 'Phone number already exists in Lead Database.'
            });
            return;
        }
        if (seenPhonesInFile.has(cleanedPhone)) {
            duplicateRows.push({
                rowNumber,
                fullName: row.fullName,
                phone: cleanedPhone,
                reason: 'Duplicate phone number within this Excel file.'
            });
            return;
        }
        if (cleanedEmail && existingEmails.has(cleanedEmail)) {
            duplicateRows.push({
                rowNumber,
                fullName: row.fullName,
                phone: cleanedPhone,
                reason: `Email "${cleanedEmail}" already exists in Lead Database.`
            });
            return;
        }
        if (cleanedEmail && seenEmailsInFile.has(cleanedEmail)) {
            duplicateRows.push({
                rowNumber,
                fullName: row.fullName,
                phone: cleanedPhone,
                reason: `Duplicate email "${cleanedEmail}" within this Excel file.`
            });
            return;
        }

        seenPhonesInFile.add(cleanedPhone);
        if (cleanedEmail) seenEmailsInFile.add(cleanedEmail);

        validLeads.push({
            FullName: row.fullName,
            Phone: cleanedPhone,
            Email: cleanedEmail,
            CompanyName: row.companyName,
            ServiceInterested: row.serviceInterested || 'N/A',
            Address: row.address,
            Status: row.status || 'Interested',
            CallNote: row.callNote || 'Imported from Excel'
        });
    });

    return {
        totalNonEmptyRows,
        validLeads,
        duplicateRows,
        invalidRows
    };
};

export const buildImportCsvText = (validLeads) => {
    const sheet = XLSX.utils.json_to_sheet(validLeads, {
        header: ['FullName', 'Phone', 'Email', 'CompanyName', 'ServiceInterested', 'Address', 'Status', 'CallNote']
    });
    return XLSX.utils.sheet_to_csv(sheet);
};
