import { z } from 'zod';

/**
 * Convert a Zod schema to JSON Schema format for MCP tool definitions.
 * This is a simplified converter that handles the common cases we use.
 */
export function zodToJsonSchema(schema: z.ZodTypeAny | { _def: { typeName: string } }): Record<string, unknown> {
  return processZodType(schema as z.ZodTypeAny);
}

function processZodType(schema: z.ZodTypeAny): Record<string, unknown> {
  const typeName = schema._def.typeName;

  switch (typeName) {
    case 'ZodObject':
      return processObject(schema as z.ZodObject<z.ZodRawShape>);
    case 'ZodString':
      return processString(schema as z.ZodString);
    case 'ZodNumber':
      return processNumber(schema as z.ZodNumber);
    case 'ZodBoolean':
      return { type: 'boolean', description: schema.description };
    case 'ZodArray':
      return processArray(schema as z.ZodArray<z.ZodTypeAny>);
    case 'ZodEnum':
      return processEnum(schema as z.ZodEnum<[string, ...string[]]>);
    case 'ZodOptional':
      return processZodType((schema as z.ZodOptional<z.ZodTypeAny>)._def.innerType);
    case 'ZodDefault':
      return {
        ...processZodType((schema as z.ZodDefault<z.ZodTypeAny>)._def.innerType),
        default: (schema as z.ZodDefault<z.ZodTypeAny>)._def.defaultValue(),
      };
    case 'ZodNullable':
      return processZodType((schema as z.ZodNullable<z.ZodTypeAny>)._def.innerType);
    case 'ZodEffects':
      // .refine(), .transform(), .superRefine() wrap the inner type in ZodEffects
      return processZodType((schema as z.ZodEffects<z.ZodTypeAny>)._def.schema);
    default:
      return { type: 'string' };
  }
}

function processObject(schema: z.ZodObject<z.ZodRawShape>): Record<string, unknown> {
  const shape = schema._def.shape();
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const [key, value] of Object.entries(shape)) {
    const zodValue = value as z.ZodTypeAny;
    properties[key] = processZodType(zodValue);

    // Check if field is required (not optional and not default)
    if (!isOptional(zodValue)) {
      required.push(key);
    }
  }

  const result: Record<string, unknown> = {
    type: 'object',
    properties,
  };

  if (required.length > 0) {
    result.required = required;
  }

  if (schema.description) {
    result.description = schema.description;
  }

  return result;
}

function processString(schema: z.ZodString): Record<string, unknown> {
  const result: Record<string, unknown> = { type: 'string' };

  if (schema.description) {
    result.description = schema.description;
  }

  for (const check of schema._def.checks) {
    switch (check.kind) {
      case 'min':
        result.minLength = check.value;
        break;
      case 'max':
        result.maxLength = check.value;
        break;
      case 'length':
        result.minLength = check.value;
        result.maxLength = check.value;
        break;
      case 'uuid':
        result.format = 'uuid';
        break;
    }
  }

  return result;
}

function processNumber(schema: z.ZodNumber): Record<string, unknown> {
  const result: Record<string, unknown> = { type: 'number' };

  if (schema.description) {
    result.description = schema.description;
  }

  for (const check of schema._def.checks) {
    switch (check.kind) {
      case 'int':
        result.type = 'integer';
        break;
      case 'min':
        result.minimum = check.value;
        break;
      case 'max':
        result.maximum = check.value;
        break;
    }
  }

  return result;
}

function processArray(schema: z.ZodArray<z.ZodTypeAny>): Record<string, unknown> {
  const result: Record<string, unknown> = {
    type: 'array',
    items: processZodType(schema._def.type),
  };

  if (schema.description) {
    result.description = schema.description;
  }

  if (schema._def.maxLength !== null) {
    result.maxItems = schema._def.maxLength.value;
  }

  if (schema._def.minLength !== null) {
    result.minItems = schema._def.minLength.value;
  }

  return result;
}

function processEnum(schema: z.ZodEnum<[string, ...string[]]>): Record<string, unknown> {
  const result: Record<string, unknown> = {
    type: 'string',
    enum: schema._def.values,
  };

  if (schema.description) {
    result.description = schema.description;
  }

  return result;
}

function isOptional(schema: z.ZodTypeAny): boolean {
  const typeName = schema._def.typeName;
  return typeName === 'ZodOptional' || typeName === 'ZodDefault';
}
