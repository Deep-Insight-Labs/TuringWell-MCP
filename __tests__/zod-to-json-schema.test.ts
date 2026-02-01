import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { zodToJsonSchema } from '../src/utils/zod-to-json-schema.js';

describe('zodToJsonSchema', () => {
  it('should convert simple string schema', () => {
    const schema = z.string().describe('A test string');
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'string',
      description: 'A test string',
    });
  });

  it('should convert string with constraints', () => {
    const schema = z.string().min(5).max(100);
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'string',
      minLength: 5,
      maxLength: 100,
    });
  });

  it('should convert UUID string', () => {
    const schema = z.string().uuid();
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'string',
      format: 'uuid',
    });
  });

  it('should convert number schema', () => {
    const schema = z.number().min(1).max(100);
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'number',
      minimum: 1,
      maximum: 100,
    });
  });

  it('should convert integer schema', () => {
    const schema = z.number().int();
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'integer',
    });
  });

  it('should convert boolean schema', () => {
    const schema = z.boolean().describe('A flag');
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'boolean',
      description: 'A flag',
    });
  });

  it('should convert enum schema', () => {
    const schema = z.enum(['a', 'b', 'c']);
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'string',
      enum: ['a', 'b', 'c'],
    });
  });

  it('should convert array schema', () => {
    const schema = z.array(z.string()).max(5);
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'array',
      items: { type: 'string' },
      maxItems: 5,
    });
  });

  it('should convert object schema', () => {
    const schema = z.object({
      name: z.string(),
      age: z.number().optional(),
    });
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'object',
      properties: {
        name: { type: 'string' },
        age: { type: 'number' },
      },
      required: ['name'],
    });
  });

  it('should handle default values', () => {
    const schema = z.object({
      limit: z.number().default(20),
    });
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'object',
      properties: {
        limit: { type: 'number', default: 20 },
      },
    });
  });

  it('should handle nested objects', () => {
    const schema = z.object({
      user: z.object({
        name: z.string(),
      }),
    });
    const result = zodToJsonSchema(schema);

    expect(result).toEqual({
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            name: { type: 'string' },
          },
          required: ['name'],
        },
      },
      required: ['user'],
    });
  });
});
