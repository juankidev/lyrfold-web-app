import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_CONFIG } from '../api/api-config';

interface AvatarDto {
  readonly avatar_url: string | null;
}

/**
 * The Lyrfold API's `/me` endpoints: what the app knows about the signed-in person beyond what
 * the auth service stores. Stateless; `AuthService` keeps the result. The API owns the avatar
 * file and hands out a signed, expiring link that works in `<img src>` without headers.
 */
@Injectable({ providedIn: 'root' })
export class ProfileApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_CONFIG).baseUrl;

  /** The link to the avatar, or null when the person has none. */
  avatarUrl(): Observable<string | null> {
    return this.http.get<AvatarDto>(`${this.baseUrl}/me`).pipe(map((me) => me.avatar_url));
  }

  /** Replaces the avatar. Returns the link to the new one. */
  uploadAvatar(image: File): Observable<string> {
    const form = new FormData();
    form.append('image', image);
    return this.http
      .put<{ avatar_url: string }>(`${this.baseUrl}/me/avatar`, form)
      .pipe(map((me) => me.avatar_url));
  }

  removeAvatar(): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/me/avatar`);
  }
}
