'use strict';

const openfdaClient = require('../services/openfda.client');

async function lookupDrugApi(req, res) {
  const result = await openfdaClient.lookupDrug(req.query.q);
  return res.status(200).json(result);
}

async function renderPrescriptionsPage(req, res) {
  const q = req.query.q !== undefined ? String(req.query.q).trim() : '';

  if (q === '') {
    return res.render('prescriptions', {
      title: 'Drug Label Lookup',
      query: '',
      result: null,
      error: null
    });
  }

  try {
    const result = await openfdaClient.lookupDrug(q);
    return res.render('prescriptions', {
      title: 'Drug Label Lookup',
      query: q,
      result,
      error: null
    });
  } catch (err) {
    const status = err.status || 502;
    return res.status(status).render('prescriptions', {
      title: 'Drug Label Lookup',
      query: q,
      result: null,
      error: err.message
    });
  }
}

module.exports = {
  lookupDrugApi,
  renderPrescriptionsPage
};
