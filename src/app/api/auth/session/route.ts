import { NextRequest, NextResponse } from 'next/server';
import {
  createTeamSessionToken,
  isTeamAuthenticated,
  TEAM_COOKIE_NAME,
  verifyPinInput,
} from '@/lib/auth';

export async function GET() {
  const authenticated = await isTeamAuthenticated();
  return NextResponse.json({ authenticated });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { pin?: string };
    const pin = String(body?.pin ?? '');

    if (!pin) {
      return NextResponse.json(
        { error: 'PIN wajib diisi.' },
        { status: 400 },
      );
    }

    if (!verifyPinInput(pin)) {
      return NextResponse.json(
        { error: 'PIN akses tidak sesuai.' },
        { status: 401 },
      );
    }

    const token = createTeamSessionToken();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(TEAM_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 14 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: 'Permintaan login tidak valid.' },
      { status: 400 },
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(TEAM_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
