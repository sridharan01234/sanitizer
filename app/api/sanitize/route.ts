import { NextResponse } from 'next/server';
import { sanitize, SanitizeOptions } from '@/lib/sanitizer';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { content, options } = body;

    if (typeof content !== 'string') {
      return NextResponse.json(
        { error: 'Content must be a string' },
        { status: 400 }
      );
    }

    const sanitizeOptions: SanitizeOptions = options || {};
    const result = sanitize(content, sanitizeOptions);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Sanitization error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
