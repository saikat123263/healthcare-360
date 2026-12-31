const paths = {};
const operations = {
  "/health": ["get"],
  "/auth/register": ["post"],
  "/auth/login": ["post"],
  "/auth/logout": ["post"],
  "/auth/reset-request": ["post"],
  "/auth/reset": ["post"],
  "/me": ["get", "patch"],
  "/directory": ["get"],
  "/providers/{id}/slots": ["get"],
  "/availability": ["post"],
  "/appointments": ["get", "post"],
  "/appointments/{id}": ["patch"],
  "/appointments/{id}/messages": ["get", "post"],
  "/records": ["get", "post"],
  "/records/{id}/file": ["get"],
  "/records/{id}/consent": ["post"],
  "/records/{id}/consent/{recipient}": ["delete"],
  "/clinical-records": ["post"],
  "/wellness": ["get", "post"],
  "/orders": ["get", "post"],
  "/orders/{id}/review": ["patch"],
  "/labs/book": ["post"],
  "/labs/bookings": ["get"],
  "/labs/bookings/{id}": ["patch"],
  "/notifications": ["get"],
  "/notifications/read": ["post"],
  "/support": ["get", "post"],
  "/support/{id}": ["patch"],
  "/hospitals/{id}/beds": ["get"],
  "/admissions": ["post"],
  "/admissions/{id}/discharge": ["patch"],
  "/admin/overview": ["get"],
  "/admin/users/{id}": ["patch"],
  "/admin/products/{id}": ["patch"],
  "/admin/articles": ["post"],
  "/admin/articles/{id}": ["patch"],
  "/payments/{invoiceId}": ["post"],
  "/payments/{invoiceId}/verify": ["post"],
};
const publicPaths = [
  "/health",
  "/directory",
  "/providers/{id}/slots",
  "/auth/register",
  "/auth/login",
  "/auth/logout",
  "/auth/reset-request",
  "/auth/reset",
];
for (const [path, methods] of Object.entries(operations)) {
  const params = [...path.matchAll(/\{(\w+)\}/g)].map((x) => ({
    name: x[1],
    in: "path",
    required: true,
    schema: { type: "string" },
  }));
  paths[path] = {};
  for (const method of methods)
    paths[path][method] = {
      summary: method.toUpperCase() + " " + path,
      parameters: params,
      security: publicPaths.includes(path) ? [] : [{ cookieAuth: [] }],
      ...(method === "post" || method === "patch"
        ? {
            requestBody: {
              content: {
                "application/json": {
                  schema: { type: "object", additionalProperties: true },
                },
              },
            },
          }
        : {}),
      responses: {
        200: { description: "Successful response" },
        400: { description: "Invalid input" },
        401: { description: "Sign in required" },
        403: { description: "Permission denied" },
        409: { description: "Conflict" },
      },
    };
}
export const apiSpec = {
  openapi: "3.0.3",
  info: {
    title: "HealthClinic 24x7 API",
    version: "1.0.0",
    description:
      "Local healthcare platform API. See docs/API.md for request examples and access rules.",
  },
  servers: [{ url: "/api" }],
  components: {
    securitySchemes: {
      cookieAuth: { type: "apiKey", in: "cookie", name: "hc_session" },
    },
  },
  paths,
};
