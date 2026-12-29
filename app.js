'use strict';

const path = require('path');
const express = require('express');
const logger = require('./middlewares/logger');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');
const pagesRoutes = require('./routes/pages.routes');
const doctorsRoutes = require('./routes/doctors.routes');
const calculatorRoutes = require('./routes/calculator.routes');
const apiRoutes = require('./routes/api.routes');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use((req, res, next) => {
  res.locals.studentName = 'Adiyat Smagul';
  res.locals.studentId = '251597';
  res.locals.variantTitle = 'Variant 14: Clinic Appointments';
  res.locals.currentPath = req.path;
  next();
});

app.use(express.urlencoded({ extended: true, limit: '20kb' }));
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(logger);

app.use('/', pagesRoutes);
app.use('/doctors', doctorsRoutes);
app.use('/calculator', calculatorRoutes);
app.use('/api', apiRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
