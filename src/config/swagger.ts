export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'NARA Academic Assistant API',
    version: '2.0.0',
    description:
      'REST API untuk NARA Academic Assistant (Express.js + TypeScript + Supabase PostgreSQL + Cloudflare R2)',
  },
  servers: [
    { url: '/', description: 'Current Server' },
  ],
  tags: [
    { name: 'System' },
    { name: 'Semesters' },
    { name: 'Lecturers' },
    { name: 'Course PICs' },
    { name: 'Courses' },
    { name: 'Schedules' },
    { name: 'Students' },
    { name: 'Tasks' },
    { name: 'Holidays' },
    { name: 'Kas - Weeks' },
    { name: 'Kas - Payments' },
    { name: 'Kas - Expenses' },
    { name: 'Kas - Reports' },
    { name: 'Kas - Spreadsheet' },
    { name: 'Reminders' },
    { name: 'WhatsApp' },
  ],
  paths: {
    '/api/ping': {
      get: {
        tags: ['System'],
        summary: 'Health check',
        responses: { '200': { description: 'API is online' } },
      },
    },
    '/api/semesters': {
      get: { tags: ['Semesters'], summary: 'List semesters', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Semesters'], summary: 'Create semester', responses: { '201': { description: 'Created' } } },
    },
    '/api/semesters/{id}': {
      get: { tags: ['Semesters'], summary: 'Get semester', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Semesters'], summary: 'Update semester', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Semesters'], summary: 'Delete semester', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/lecturers': {
      get: { tags: ['Lecturers'], summary: 'List lecturers', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Lecturers'], summary: 'Create lecturer', responses: { '201': { description: 'Created' } } },
    },
    '/api/lecturers/{id}': {
      get: { tags: ['Lecturers'], summary: 'Get lecturer', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Lecturers'], summary: 'Update lecturer', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Lecturers'], summary: 'Delete lecturer', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/course-pics': {
      get: { tags: ['Course PICs'], summary: 'List course PICs', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Course PICs'], summary: 'Create course PIC', responses: { '201': { description: 'Created' } } },
    },
    '/api/course-pics/{id}': {
      get: { tags: ['Course PICs'], summary: 'Get course PIC', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Course PICs'], summary: 'Update course PIC', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Course PICs'], summary: 'Delete course PIC', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/courses': {
      get: { tags: ['Courses'], summary: 'List courses', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Courses'], summary: 'Create course', responses: { '201': { description: 'Created' } } },
    },
    '/api/courses/{id}': {
      get: { tags: ['Courses'], summary: 'Get course', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Courses'], summary: 'Update course', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Courses'], summary: 'Delete course', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/schedules': {
      get: { tags: ['Schedules'], summary: 'List schedules', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Schedules'], summary: 'Create schedule', responses: { '201': { description: 'Created' } } },
    },
    '/api/schedules/{id}': {
      get: { tags: ['Schedules'], summary: 'Get schedule', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Schedules'], summary: 'Update schedule', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Schedules'], summary: 'Delete schedule', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/students': {
      get: { tags: ['Students'], summary: 'List students (paginated)', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Students'], summary: 'Create student', responses: { '201': { description: 'Created' } } },
    },
    '/api/students/{id}': {
      get: { tags: ['Students'], summary: 'Get student', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Students'], summary: 'Update student', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Students'], summary: 'Delete student', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/tasks': {
      get: { tags: ['Tasks'], summary: 'List tasks', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Tasks'], summary: 'Create task', responses: { '201': { description: 'Created' } } },
    },
    '/api/tasks/{id}/toggle-complete': {
      patch: { tags: ['Tasks'], summary: 'Toggle task completion', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/tasks/{id}': {
      get: { tags: ['Tasks'], summary: 'Get task', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Tasks'], summary: 'Update task', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Tasks'], summary: 'Delete task', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/holidays/check': {
      get: { tags: ['Holidays'], summary: 'Check if date is holiday', responses: { '200': { description: 'OK' } } },
    },
    '/api/holidays/sync': {
      post: { tags: ['Holidays'], summary: 'Sync Indonesian national holidays', responses: { '200': { description: 'OK' } } },
    },
    '/api/holidays': {
      get: { tags: ['Holidays'], summary: 'List holidays', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Holidays'], summary: 'Create holiday', responses: { '201': { description: 'Created' } } },
    },
    '/api/holidays/{id}': {
      get: { tags: ['Holidays'], summary: 'Get holiday', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Holidays'], summary: 'Update holiday', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Holidays'], summary: 'Delete holiday', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/kas/overview': {
      get: { tags: ['Kas - Reports'], summary: 'Kas financial overview', responses: { '200': { description: 'OK' } } },
    },
    '/api/kas/matrix': {
      get: { tags: ['Kas - Reports'], summary: 'Multi-week student payment matrix', responses: { '200': { description: 'OK' } } },
    },
    '/api/kas/toggle-payment': {
      post: { tags: ['Kas - Payments'], summary: 'Toggle student payment status', responses: { '200': { description: 'OK' } } },
    },
    '/api/kas/weeks/{weekId}/students': {
      get: { tags: ['Kas - Payments'], summary: 'Get students checklist for a week', parameters: [{ name: 'weekId', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/kas/weeks': {
      get: { tags: ['Kas - Weeks'], summary: 'List kas weeks', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Kas - Weeks'], summary: 'Create kas week', responses: { '201': { description: 'Created' } } },
    },
    '/api/kas/weeks/{id}': {
      get: { tags: ['Kas - Weeks'], summary: 'Get kas week', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Kas - Weeks'], summary: 'Update kas week', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Kas - Weeks'], summary: 'Delete kas week', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/kas/expenses': {
      get: { tags: ['Kas - Expenses'], summary: 'List kas expenses (paginated)', responses: { '200': { description: 'OK' } } },
      post: {
        tags: ['Kas - Expenses'],
        summary: 'Create kas expense (uploads receipt_image to Cloudflare R2)',
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['title', 'amount', 'expense_date'],
                properties: {
                  title: { type: 'string' },
                  amount: { type: 'integer' },
                  expense_date: { type: 'string', format: 'date' },
                  receipt_image: { type: 'string', format: 'binary' },
                  notes: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Created' } },
      },
    },
    '/api/kas/expenses/{id}': {
      get: { tags: ['Kas - Expenses'], summary: 'Get kas expense', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Kas - Expenses'], summary: 'Update kas expense (with optional R2 receipt upload)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Kas - Expenses'], summary: 'Delete kas expense (deletes R2 receipt)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/kas/spreadsheet/status': {
      get: { tags: ['Kas - Spreadsheet'], summary: 'Spreadsheet sync status', responses: { '200': { description: 'OK' } } },
    },
    '/api/kas/spreadsheet/payload': {
      get: { tags: ['Kas - Spreadsheet'], summary: 'Preview spreadsheet payload', responses: { '200': { description: 'OK' } } },
    },
    '/api/kas/spreadsheet/sync': {
      post: { tags: ['Kas - Spreadsheet'], summary: 'Trigger spreadsheet sync', responses: { '200': { description: 'OK' } } },
    },
    '/api/reminders/test-whatsapp': {
      post: { tags: ['Reminders'], summary: 'Send test WhatsApp message via Fonnte', responses: { '200': { description: 'OK' } } },
    },
    '/api/reminders/trigger-d-minus-one': {
      post: { tags: ['Reminders'], summary: 'Trigger H-1 reminders (16:00 WIB)', responses: { '200': { description: 'OK' } } },
    },
    '/api/reminders/trigger-morning': {
      post: { tags: ['Reminders'], summary: 'Trigger morning reminders (05:00 WIB)', responses: { '200': { description: 'OK' } } },
    },
    '/api/reminders/trigger-preclass': {
      post: { tags: ['Reminders'], summary: 'Trigger pre-class 1-hour reminders', responses: { '200': { description: 'OK' } } },
    },
    '/api/reminders/trigger-daily-tasks': {
      post: { tags: ['Reminders'], summary: 'Trigger daily task reminder (18:00 WIB)', responses: { '200': { description: 'OK' } } },
    },
    '/api/reminders/logs': {
      get: { tags: ['Reminders'], summary: 'List reminder delivery logs', responses: { '200': { description: 'OK' } } },
    },
    '/api/webhook/fonnte': {
      get: { tags: ['WhatsApp'], summary: 'Fonnte webhook verification', responses: { '200': { description: 'OK' } } },
      post: { tags: ['WhatsApp'], summary: 'Handle incoming Fonnte WhatsApp command', responses: { '200': { description: 'OK' } } },
    },
  },
};
