import { API_VERSION } from '../lib/response';

const paginationParams = [
  {
    name: 'page',
    in: 'query',
    description: 'Page number',
    required: false,
    schema: { type: 'integer', default: 1 },
  },
  {
    name: 'per_page',
    in: 'query',
    description: 'Items per page (max 100)',
    required: false,
    schema: { type: 'integer', default: 10 },
  },
];

const semesterParam = {
  name: 'semester_id',
  in: 'query',
  description: 'Filter by semester ID, or "all" for all semesters (defaults to active semester)',
  required: false,
  schema: { type: 'string' },
};

const paginatedOkResponse = {
  '200': {
    description: 'Paginated list retrieved successfully',
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/PaginatedResponse' },
      },
    },
  },
};

export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'NARA Academic Assistant API',
    version: API_VERSION,
    description:
      'REST API untuk NARA Academic Assistant (Express.js + TypeScript + Supabase PostgreSQL + Cloudflare R2)',
  },
  servers: [{ url: '/', description: 'Current Server' }],
  components: {
    schemas: {
      PaginationMeta: {
        type: 'object',
        properties: {
          total: { type: 'integer', example: 50 },
          per_page: { type: 'integer', example: 10 },
          current_page: { type: 'integer', example: 1 },
          last_page: { type: 'integer', example: 5 },
          has_more: { type: 'boolean', example: true },
        },
      },
      ApiResponse: {
        type: 'object',
        properties: {
          code: { type: 'integer', example: 200 },
          message: { type: 'string', example: 'success' },
          data: { nullable: true },
          timestamp: { type: 'string', example: '2026-12-30T23:00:00+07:00' },
          version: { type: 'string', example: API_VERSION },
        },
      },
      PaginatedResponse: {
        type: 'object',
        properties: {
          code: { type: 'integer', example: 200 },
          message: { type: 'string', example: 'success' },
          data: {
            type: 'object',
            properties: {
              items: { type: 'array', items: { type: 'object' } },
              pagination: { $ref: '#/components/schemas/PaginationMeta' },
            },
          },
          timestamp: { type: 'string', example: '2026-12-30T23:00:00+07:00' },
          version: { type: 'string', example: API_VERSION },
        },
      },
    },
  },
  tags: [
    { name: 'System' },
    { name: 'Semesters' },
    { name: 'Lecturers' },
    { name: 'Course PICs' },
    { name: 'Courses' },
    { name: 'Schedules' },
    { name: 'Students' },
    { name: 'Tasks' },
    { name: 'Announcements' },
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
      get: {
        tags: ['Semesters'],
        summary: 'List semesters (paginated)',
        parameters: [...paginationParams],
        responses: paginatedOkResponse,
      },
      post: { tags: ['Semesters'], summary: 'Create semester', responses: { '201': { description: 'Created' } } },
    },
    '/api/semesters/{id}': {
      get: { tags: ['Semesters'], summary: 'Get semester', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Semesters'], summary: 'Update semester', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Semesters'], summary: 'Delete semester', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/lecturers': {
      get: {
        tags: ['Lecturers'],
        summary: 'List lecturers (paginated)',
        parameters: [...paginationParams],
        responses: paginatedOkResponse,
      },
      post: { tags: ['Lecturers'], summary: 'Create lecturer', responses: { '201': { description: 'Created' } } },
    },
    '/api/lecturers/{id}': {
      get: { tags: ['Lecturers'], summary: 'Get lecturer', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Lecturers'], summary: 'Update lecturer', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Lecturers'], summary: 'Delete lecturer', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/course-pics': {
      get: {
        tags: ['Course PICs'],
        summary: 'List course PICs (paginated)',
        parameters: [...paginationParams],
        responses: paginatedOkResponse,
      },
      post: { tags: ['Course PICs'], summary: 'Create course PIC', responses: { '201': { description: 'Created' } } },
    },
    '/api/course-pics/{id}': {
      get: { tags: ['Course PICs'], summary: 'Get course PIC', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Course PICs'], summary: 'Update course PIC', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Course PICs'], summary: 'Delete course PIC', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/courses': {
      get: {
        tags: ['Courses'],
        summary: 'List courses (paginated, defaults to active semester)',
        parameters: [...paginationParams, semesterParam],
        responses: paginatedOkResponse,
      },
      post: { tags: ['Courses'], summary: 'Create course', responses: { '201': { description: 'Created' } } },
    },
    '/api/courses/{id}': {
      get: { tags: ['Courses'], summary: 'Get course', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Courses'], summary: 'Update course', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Courses'], summary: 'Delete course', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/schedules': {
      get: {
        tags: ['Schedules'],
        summary: 'List schedules (paginated, defaults to active semester)',
        parameters: [
          ...paginationParams,
          semesterParam,
          { name: 'day', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'is_active', in: 'query', required: false, schema: { type: 'boolean' } },
        ],
        responses: paginatedOkResponse,
      },
      post: { tags: ['Schedules'], summary: 'Create schedule', responses: { '201': { description: 'Created' } } },
    },
    '/api/schedules/{id}': {
      get: { tags: ['Schedules'], summary: 'Get schedule', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Schedules'], summary: 'Update schedule', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Schedules'], summary: 'Delete schedule', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/students': {
      get: {
        tags: ['Students'],
        summary: 'List students (paginated)',
        parameters: [
          ...paginationParams,
          { name: 'search', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'is_active', in: 'query', required: false, schema: { type: 'boolean' } },
        ],
        responses: paginatedOkResponse,
      },
      post: { tags: ['Students'], summary: 'Create student', responses: { '201': { description: 'Created' } } },
    },
    '/api/students/{id}': {
      get: { tags: ['Students'], summary: 'Get student', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Students'], summary: 'Update student', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Students'], summary: 'Delete student', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/tasks': {
      get: {
        tags: ['Tasks'],
        summary: 'List tasks (paginated, defaults to active semester)',
        parameters: [
          ...paginationParams,
          semesterParam,
          { name: 'course_id', in: 'query', required: false, schema: { type: 'integer' } },
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['pending', 'completed'] } },
          { name: 'is_completed', in: 'query', required: false, schema: { type: 'boolean' } },
        ],
        responses: paginatedOkResponse,
      },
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
    '/api/announcements': {
      get: {
        tags: ['Announcements'],
        summary: 'List announcements / class info (paginated)',
        parameters: [
          ...paginationParams,
          { name: 'active_only', in: 'query', description: 'Only active & non-expired announcements', required: false, schema: { type: 'boolean' } },
          { name: 'is_active', in: 'query', required: false, schema: { type: 'boolean' } },
          { name: 'search', in: 'query', required: false, schema: { type: 'string' } },
        ],
        responses: paginatedOkResponse,
      },
      post: {
        tags: ['Announcements'],
        summary: 'Create announcement (supports multiple PDF/image attachments to Cloudflare R2)',
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['title'],
                properties: {
                  title: { type: 'string' },
                  content: { type: 'string' },
                  action_url: { type: 'string', format: 'uri' },
                  deadline: { type: 'string', description: 'YYYY-MM-DD or ISO 8601' },
                  is_active: { type: 'boolean' },
                  attachments: {
                    type: 'array',
                    items: { type: 'string', format: 'binary' },
                  },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Created' } },
      },
    },
    '/api/announcements/{id}': {
      get: { tags: ['Announcements'], summary: 'Get announcement detail', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Announcements'], summary: 'Update announcement (can append PDF/image attachments)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Announcements'], summary: 'Delete announcement & R2 attachments', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/announcements/{id}/attachments/{attachmentId}': {
      delete: {
        tags: ['Announcements'],
        summary: 'Delete a single attachment from announcement & R2',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'attachmentId', in: 'path', required: true, schema: { type: 'integer' } },
        ],
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/announcements/{id}/broadcast': {
      post: {
        tags: ['Announcements'],
        summary: 'Immediately broadcast announcement to WhatsApp group',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/holidays/check': {
      get: { tags: ['Holidays'], summary: 'Check if date is holiday', responses: { '200': { description: 'OK' } } },
    },
    '/api/holidays/sync': {
      post: { tags: ['Holidays'], summary: 'Sync Indonesian national holidays', responses: { '200': { description: 'OK' } } },
    },
    '/api/holidays': {
      get: {
        tags: ['Holidays'],
        summary: 'List holidays (paginated)',
        parameters: [
          ...paginationParams,
          { name: 'year', in: 'query', required: false, schema: { type: 'integer' } },
          { name: 'type', in: 'query', required: false, schema: { type: 'string' } },
        ],
        responses: paginatedOkResponse,
      },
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
      get: {
        tags: ['Kas - Payments'],
        summary: 'Get students checklist for a week (paginated)',
        parameters: [
          { name: 'weekId', in: 'path', required: true, schema: { type: 'integer' } },
          ...paginationParams,
          { name: 'search', in: 'query', required: false, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/kas/weeks': {
      get: {
        tags: ['Kas - Weeks'],
        summary: 'List kas weeks (paginated)',
        parameters: [
          ...paginationParams,
          { name: 'type', in: 'query', required: false, schema: { type: 'string', enum: ['routine', 'incidental'] } },
          { name: 'year', in: 'query', required: false, schema: { type: 'integer' } },
          { name: 'month', in: 'query', required: false, schema: { type: 'integer' } },
        ],
        responses: paginatedOkResponse,
      },
      post: { tags: ['Kas - Weeks'], summary: 'Create kas week', responses: { '201': { description: 'Created' } } },
    },
    '/api/kas/weeks/{id}': {
      get: { tags: ['Kas - Weeks'], summary: 'Get kas week', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      put: { tags: ['Kas - Weeks'], summary: 'Update kas week', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Kas - Weeks'], summary: 'Delete kas week', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'OK' } } },
    },
    '/api/kas/expenses': {
      get: {
        tags: ['Kas - Expenses'],
        summary: 'List kas expenses (paginated)',
        parameters: [
          ...paginationParams,
          { name: 'search', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'year', in: 'query', required: false, schema: { type: 'integer' } },
          { name: 'month', in: 'query', required: false, schema: { type: 'integer' } },
        ],
        responses: paginatedOkResponse,
      },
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
    '/api/reminders/trigger-announcements': {
      post: { tags: ['Reminders'], summary: 'Trigger daily announcement reminder (18:00 WIB, runs even on holidays)', responses: { '200': { description: 'OK' } } },
    },
    '/api/reminders/logs': {
      get: {
        tags: ['Reminders'],
        summary: 'List reminder delivery logs (paginated)',
        parameters: [
          ...paginationParams,
          { name: 'type', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['sent', 'failed', 'pending'] } },
          { name: 'date', in: 'query', required: false, schema: { type: 'string', format: 'date' } },
        ],
        responses: paginatedOkResponse,
      },
    },
    '/api/webhook/fonnte': {
      get: { tags: ['WhatsApp'], summary: 'Fonnte webhook verification', responses: { '200': { description: 'OK' } } },
      post: { tags: ['WhatsApp'], summary: 'Handle incoming Fonnte WhatsApp command', responses: { '200': { description: 'OK' } } },
    },
  },
};
