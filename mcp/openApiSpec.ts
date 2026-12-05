import {
  PRIMITIVE_VALUES,
  PRESET_VALUES,
  SHADING_VALUES,
  LIGHTING_VALUES,
  EASING_VALUES,
  TEXTURE_VALUES,
} from './studioMcp.ts';

export function buildConnectorOpenApiSpec(serverOrigin: string, authRequired: boolean) {
  const securitySchemes = authRequired
    ? {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          description: 'Provide the configured MCP_AUTH_TOKEN as a Bearer token.',
        },
        apiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: 'Alternative API key header matching MCP_AUTH_TOKEN.',
        },
      }
    : undefined;

  const security = authRequired ? [{ bearerAuth: [] }, { apiKeyAuth: [] }] : [];

  return {
    openapi: '3.1.0',
    info: {
      title: 'Blender Web Studio Universal AI Connector API',
      version: '1.1.0',
      description:
        'Create, transform, paint, animate, and capture live 3D scenes in Blender Web Studio. Compatible with ChatGPT Custom Actions, Claude/MCP Connectors, Gemini Extensions, LangChain, and custom REST agents.',
    },
    servers: [
      {
        url: serverOrigin,
        description: 'Live Blender Web Studio Server',
      },
    ],
    ...(securitySchemes ? { components: { securitySchemes } } : {}),
    security,
    paths: {
      '/api/connector/scene': {
        get: {
          operationId: 'getScene',
          summary: 'Inspect the live 3D scene, objects, keyframes, timeline, and lighting',
          responses: {
            '200': {
              description: 'Current scene snapshot',
            },
          },
        },
      },
      '/api/connector/primitives': {
        get: {
          operationId: 'listCatalog',
          summary: 'List supported 3D primitives, animation presets, shading modes, and textures',
          responses: {
            '200': {
              description: 'Supported studio options',
            },
          },
        },
      },
      '/api/connector/objects': {
        post: {
          operationId: 'addObject',
          summary: 'Add a new 3D mesh primitive or studio light to the scene',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['primitive'],
                  properties: {
                    primitive: { type: 'string', enum: [...PRIMITIVE_VALUES] },
                    name: { type: 'string' },
                    position: {
                      type: 'array',
                      items: { type: 'number' },
                      minItems: 3,
                      maxItems: 3,
                    },
                    rotation: {
                      type: 'array',
                      items: { type: 'number' },
                      minItems: 3,
                      maxItems: 3,
                    },
                    scale: {
                      type: 'array',
                      items: { type: 'number' },
                      minItems: 3,
                      maxItems: 3,
                    },
                    color: { type: 'string', description: 'Hex color like #e87d0d' },
                    metalness: { type: 'number', minimum: 0, maximum: 1 },
                    roughness: { type: 'number', minimum: 0, maximum: 1 },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Object added to scene' },
          },
        },
      },
      '/api/connector/objects/{objectId}': {
        patch: {
          operationId: 'transformObject',
          summary: 'Move, rotate (degrees), scale, rename, or toggle visibility on an object',
          parameters: [
            {
              name: 'objectId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
              description: 'Object ID or "selected" to target the currently selected object',
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    position: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
                    rotation: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
                    scale: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
                    visible: { type: 'boolean' },
                    newName: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Object transformed' },
          },
        },
        delete: {
          operationId: 'deleteObject',
          summary: 'Delete an object from the scene',
          parameters: [
            {
              name: 'objectId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': { description: 'Object deleted' },
          },
        },
      },
      '/api/connector/objects/{objectId}/animate': {
        post: {
          operationId: 'applyAnimationPreset',
          summary: 'Apply a 1-tap looping animation preset to an object',
          parameters: [
            {
              name: 'objectId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
              description: 'Object ID or "selected"',
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['preset'],
                  properties: {
                    preset: { type: 'string', enum: [...PRESET_VALUES] },
                    totalFrames: { type: 'number', minimum: 12, maximum: 600 },
                    play: { type: 'boolean' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Animation preset applied' },
          },
        },
      },
      '/api/connector/objects/{objectId}/keyframes': {
        post: {
          operationId: 'setKeyframes',
          summary: 'Create or update custom animation keyframes on an object',
          parameters: [
            {
              name: 'objectId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['keyframes'],
                  properties: {
                    keyframes: {
                      type: 'array',
                      items: {
                        type: 'object',
                        required: ['frame'],
                        properties: {
                          frame: { type: 'number', minimum: 1, maximum: 2400 },
                          position: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
                          rotation: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
                          scale: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
                        },
                      },
                    },
                    replaceAll: { type: 'boolean' },
                    easing: { type: 'string', enum: [...EASING_VALUES] },
                    play: { type: 'boolean' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Keyframes updated' },
          },
        },
        delete: {
          operationId: 'clearKeyframes',
          summary: 'Clear animation keyframes from an object',
          parameters: [
            {
              name: 'objectId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': { description: 'Keyframes cleared' },
          },
        },
      },
      '/api/connector/objects/{objectId}/material': {
        post: {
          operationId: 'updateMaterial',
          summary: 'Update PBR color, metalness, roughness, glass transmission, glow, or texture',
          parameters: [
            {
              name: 'objectId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
              description: 'Object ID or "selected"',
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    color: { type: 'string' },
                    metalness: { type: 'number', minimum: 0, maximum: 1 },
                    roughness: { type: 'number', minimum: 0, maximum: 1 },
                    clearcoat: { type: 'number', minimum: 0, maximum: 1 },
                    transmission: { type: 'number', minimum: 0, maximum: 0.95 },
                    emissive: { type: 'string' },
                    emissiveIntensity: { type: 'number', minimum: 0, maximum: 5 },
                    textureType: { type: 'string', enum: [...TEXTURE_VALUES] },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Material updated' },
          },
        },
      },
      '/api/connector/timeline': {
        post: {
          operationId: 'controlTimeline',
          summary: 'Play, pause, scrub frame, or adjust FPS, totalFrames, loop, and easing',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    playing: { type: 'boolean' },
                    currentFrame: { type: 'number', minimum: 1, maximum: 2400 },
                    totalFrames: { type: 'number', minimum: 12, maximum: 2400 },
                    fps: { type: 'number', minimum: 6, maximum: 60 },
                    loop: { type: 'boolean' },
                    easing: { type: 'string', enum: [...EASING_VALUES] },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Timeline updated' },
          },
        },
      },
      '/api/connector/viewport': {
        post: {
          operationId: 'setCameraAndShading',
          summary: 'Switch camera angle preset, viewport shading mode, or studio lighting rig',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    cameraPreset: {
                      type: 'string',
                      enum: ['perspective', 'front', 'right', 'top', 'frame'],
                    },
                    shadingMode: { type: 'string', enum: [...SHADING_VALUES] },
                    lightingPreset: { type: 'string', enum: [...LIGHTING_VALUES] },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Viewport updated' },
          },
        },
      },
      '/api/connector/capture': {
        post: {
          operationId: 'triggerCapture',
          summary: 'Take a PNG photo or record a looping animation video in connected browser viewports',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['kind'],
                  properties: {
                    kind: { type: 'string', enum: ['photo', 'video'] },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Capture dispatched to viewport' },
          },
        },
      },
      '/api/connector/tool': {
        post: {
          operationId: 'runStudioTool',
          summary: 'Universal tool dispatcher accepting any MCP tool name and arguments JSON object',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['tool'],
                  properties: {
                    tool: { type: 'string' },
                    arguments: { type: 'object' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Tool executed' },
          },
        },
      },
    },
  };
}
