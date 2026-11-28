import { Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, of, startWith, switchMap } from 'rxjs';
import { OverviewQueryDto } from '@merlebleu/shared';

/**
 * Loads the data of a tab each time the query changes. The signal is `undefined` while the
 * request is running, `null` when it failed (the error itself is already shown by
 * httpErrorInterceptor) and the data otherwise. Call it in an injection context.
 */
export function loadOverview<T>(
  query: Signal<OverviewQueryDto>,
  request: (query: OverviewQueryDto) => Observable<T>,
): Signal<T | null | undefined> {
  return toSignal(
    toObservable(query).pipe(
      switchMap((value) =>
        request(value).pipe(
          catchError(() => of(null)),
          startWith(undefined),
        ),
      ),
    ),
    { initialValue: undefined },
  );
}
