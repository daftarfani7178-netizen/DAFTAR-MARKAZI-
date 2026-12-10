;;; ==========================================================================
;;;  MetreCAD  -  AutoCAD bridge for "Metre Beton" application
;;;  Extracts lengths / areas / dimension values / attributes from a selection
;;;  and writes them to  %TEMP%\metre-cad.txt  for the application to import.
;;;
;;;  Commands:
;;;     METRE     - select objects, export to file
;;;     METREW    - window selection, export to file
;;;     METREALL  - export every matching object in the drawing
;;;     METREL    - pick one object, print its length / value
;;;     METRESUM  - print a summary by layer of the current selection
;;;     METREHELP - short help
;;;
;;;  Reading modes (set by the application before calling METRE):
;;;     *mc-modes*  =  "line,dim,att"   (any combination)
;;;        line  -> LINE, LWPOLYLINE, POLYLINE, ARC, CIRCLE, ELLIPSE, SPLINE
;;;        dim   -> DIMENSION
;;;        att   -> INSERT  (block attributes)
;;; ==========================================================================

(vl-load-com)

;; ---------- output paths ----------
(defun mc:tmp ( / p)
  (setq p (getenv "TEMP"))
  (if (or (= p nil) (= p "")) (setq p (getvar "TEMPPREFIX")))
  p
)

(defun mc:file () (if (and (boundp '*mc-request-data*) *mc-request-data*) *mc-request-data* (strcat (mc:tmp) "\\metre-cad.txt")))
(defun mc:status-file () (if (and (boundp '*mc-request-status*) *mc-request-status*) *mc-request-status* (strcat (mc:tmp) "\\metre-status.txt")))
(defun mc:encoding (/ v cp)
  (setq v (vl-catch-all-apply 'getvar (list "LISPSYS")))
  (if (and (not (vl-catch-all-error-p v)) (member v '(1 2))) "UTF8"
    (progn (setq cp (vl-catch-all-apply 'getvar (list "SYSCODEPAGE")))
      (if (and (= (type cp) 'STR) (member (strcase cp) '("ANSI_1250" "ANSI_1251" "ANSI_1252" "ANSI_1253" "ANSI_1254" "ANSI_1255" "ANSI_1256" "ANSI_1257" "ANSI_1258"))) (strcase cp) "ASCII"))))

;; ---------- reading modes ----------
(if (not *mc-modes*) (setq *mc-modes* "line,dim,att"))

(defun mc:has (m)
  (if (vl-string-search m (strcase *mc-modes* T)) T nil)
)

(defun mc:types ( / s)
  (setq s "")
  (if (mc:has "line") (setq s (strcat s "LINE,LWPOLYLINE,POLYLINE,ARC,CIRCLE,ELLIPSE,SPLINE,")))
  (if (mc:has "dim")  (setq s (strcat s "DIMENSION,")))
  (if (mc:has "att")  (setq s (strcat s "INSERT,")))
  (if (= s "") (setq s "LINE,LWPOLYLINE,POLYLINE,ARC,CIRCLE,DIMENSION,INSERT,"))
  (vl-string-right-trim "," s)
)

;; ---------- number formatting ----------
(defun mc:num (x)
  (if x (rtos (float x) 2 4) "0.0000")
)

;; ---------- block attributes ----------
(defun mc:att (e / o a out at tag txt)
  (setq out "")
  (if (setq o (vl-catch-all-apply 'vlax-ename->vla-object (list e)))
    (if (not (vl-catch-all-error-p o))
      (if (= :vlax-true (vl-catch-all-apply 'vla-get-HasAttributes (list o)))
        (progn
          (setq a (vl-catch-all-apply 'vlax-invoke (list o 'GetAttributes)))
          (if (not (vl-catch-all-error-p a))
            (foreach at a
              (setq tag (vl-catch-all-apply 'vla-get-TagString (list at)) txt (vl-catch-all-apply 'vla-get-TextString (list at)))
              (if (and (= (type tag) 'STR) (= (type txt) 'STR)) (setq out (strcat out tag "=" txt " ; ")))
            )
          )
        )
      )
    )
  )
  out
)

;; ---------- length of a curve ----------
(defun mc:len (e / d)
  (setq d (vl-catch-all-apply 'vlax-curve-getDistAtParam
             (list e (vl-catch-all-apply 'vlax-curve-getEndParam (list e)))))
  (if (vl-catch-all-error-p d) nil d)
)

;; ---------- area of a closed curve ----------
(defun mc:area (e / o a)
  (setq a nil)
  (if (setq o (vl-catch-all-apply 'vlax-ename->vla-object (list e)))
    (if (not (vl-catch-all-error-p o))
      (progn
        (setq a (vl-catch-all-apply 'vla-get-Area (list o)))
        (if (vl-catch-all-error-p a) (setq a nil))
      )
    )
  )
  a
)

;; ---------- extract one entity ----------
(defun mc:rec (e / ed typ lay len area nm at ob)
  (setq ed  (entget e))
  (setq typ (cdr (assoc 0 ed)))
  (setq lay (cdr (assoc 8 ed)))
  (setq len 0.0 area 0.0 nm "" at "")

  (cond
    ((= typ "LINE")
      (setq len (distance (cdr (assoc 10 ed)) (cdr (assoc 11 ed)))))

    ((= typ "LWPOLYLINE")
      (setq len (mc:len e))
      (if (= 1 (logand 1 (cdr (assoc 70 ed))))
        (setq area (mc:area e))))

    ((or (= typ "POLYLINE") (= typ "ARC") (= typ "ELLIPSE") (= typ "SPLINE"))
      (setq len (mc:len e)))

    ((= typ "CIRCLE")
      (setq len (* 2.0 pi (cdr (assoc 40 ed))))
      (setq area (* pi (expt (cdr (assoc 40 ed)) 2))))

    ((= typ "DIMENSION")
      (setq ob (vl-catch-all-apply 'vlax-ename->vla-object (list e)))
      (if (not (vl-catch-all-error-p ob))
        (progn
          (setq len (vl-catch-all-apply 'vla-get-Measurement (list ob)))
          (if (vl-catch-all-error-p len) (setq len 0.0))
        )
        (setq len 0.0)
      )
      (if (or (= len nil) (<= len 0.0))
        (progn
          (setq len (cdr (assoc 42 ed)))
          (if (= len nil) (setq len 0.0))
        )
      )
      (if (and (or (= len nil) (<= len 0.0))
               (assoc 13 ed) (assoc 14 ed))
        (setq len (distance (cdr (assoc 13 ed)) (cdr (assoc 14 ed))))
      )
      (if (member (logand 7 (cdr (assoc 70 ed))) (list 2 5))
        (setq len (* len (/ 180.0 pi)))
      ))

    ((= typ "INSERT")
      (setq nm (cdr (assoc 2 ed)))
      (setq at (mc:att e)))

    ((or (= typ "TEXT") (= typ "MTEXT"))
      (setq nm (cdr (assoc 1 ed))))

    ((= typ "HATCH")
      (setq area (mc:area e)))
  )

  (if (or (= len nil) (< len 0.0)) (setq len 0.0))
  (if (or (= area nil) (< area 0.0)) (setq area 0.0))
  (list typ lay len area nm at)
)

;; ---------- write status ----------
(defun mc:status (n / f)
  (if (setq f (open (mc:status-file) "w"))
    (progn
      (write-line (strcat "DONE|" (itoa n) "|" (mc:num (getvar "TDUSRTIMER")) "|" (mc:encoding)) f)
      (close f)
    )
  )
)

;; ---------- empty selection ----------
(defun mc:empty ( / f)
  (if (setq f (open (mc:status-file) "w"))
    (progn (write-line "EMPTY|0" f) (close f))
  )
)

;; ---------- summary by layer ----------
(defun mc:summary (ss f / i n e r lay lst found cnt tot)
  (setq lst nil i 0 n (sslength ss))
  (repeat n
    (setq e (ssname ss i))
    (setq r (mc:rec e))
    (setq lay (nth 1 r))
    (setq found (assoc lay lst))
    (if found
      (progn
        (setq cnt (1+ (cadr found)))
        (setq tot (+ (caddr found) (nth 2 r)))
        (setq lst (subst (list lay cnt tot) found lst))
      )
      (setq lst (cons (list lay 1 (nth 2 r)) lst))
    )
    (setq i (1+ i))
  )
  (if f
    (foreach item lst
      (write-line (strcat (nth 0 item) "|" (itoa (nth 1 item)) "|" (mc:num (nth 2 item))) f)
    )
  )
)

;; ---------- main export ----------
(defun mc:export (ss / f i e r n)
  (if (and ss (> (sslength ss) 0))
    (progn
      (setq f (if (= (mc:encoding) "UTF8") (open (mc:file) "w" "utf8") (open (mc:file) "w")))
      (setq *mc-output-handle* f)
      (write-line "TYPE|LAYER|LENGTH|AREA|NAME|ATTR" f)
      (setq i 0)
      (setq n (sslength ss))
      (repeat n
        (setq e (ssname ss i))
        (setq r (mc:rec e))
        (write-line
          (strcat (nth 0 r) "|" (nth 1 r) "|" (mc:num (nth 2 r)) "|"
                  (mc:num (nth 3 r)) "|" (nth 4 r) "|" (nth 5 r))
          f)
        (setq i (1+ i))
      )
      (write-line "#SUMMARY" f)
      (write-line "LAYER|COUNT|TOTAL_LENGTH" f)
      (mc:summary ss f)
      (close f)
      (setq *mc-output-handle* nil)
      (mc:status n)
      (princ (strcat "\n[MetreCAD] " (itoa n) " objects exported."))
      (princ "\n[MetreCAD] Return to the application - data is ready.")
    )
    (progn
      (mc:empty)
      (princ "\n[MetreCAD] Nothing selected.")
    )
  )
  (princ)
)

;; ---------- commands ----------
(defun c:METRE ( / ss)
  (princ (strcat "\n[MetreCAD] Select objects (" (mc:types) "): "))
  (setq ss (ssget (list (cons 0 (mc:types)))))
  (mc:export ss)
  (princ)
)

;; uses the objects already selected in the drawing (pickfirst)
(defun c:METRESEL ( / ss)
  (setq ss (ssget "I" (list (cons 0 (mc:types)))))
  (if ss
    (mc:export ss)
    (progn
      (mc:empty)
      (princ "\n[MetreCAD] Nothing selected in the drawing.")
    )
  )
  (princ)
)

(defun c:METREW ( / ss)
  (princ "\n[MetreCAD] Window select: ")
  (setq ss (ssget (list (cons 0 (mc:types)))))
  (mc:export ss)
  (princ)
)

(defun c:METREL ( / e r)
  (princ "\n[MetreCAD] Pick an object: ")
  (if (setq e (car (entsel)))
    (progn
      (setq r (mc:rec e))
      (princ (strcat "\n[MetreCAD] Type : " (nth 0 r)))
      (princ (strcat "\n[MetreCAD] Layer: " (nth 1 r)))
      (princ (strcat "\n[MetreCAD] Length / Value: " (mc:num (nth 2 r))))
      (if (> (nth 3 r) 0.0)
        (princ (strcat "\n[MetreCAD] Area : " (mc:num (nth 3 r)))))
      (if (/= (nth 4 r) "")
        (princ (strcat "\n[MetreCAD] Name : " (nth 4 r))))
      (if (/= (nth 5 r) "")
        (princ (strcat "\n[MetreCAD] Attr : " (nth 5 r))))
    )
    (princ "\n[MetreCAD] Nothing picked.")
  )
  (princ)
)

(defun c:METREALL ( / ss)
  (princ "\n[MetreCAD] Exporting every matching object...")
  (setq ss (ssget "X" (list (cons 0 (mc:types)))))
  (mc:export ss)
  (princ)
)

(defun c:METREHELP ()
  (princ "\n=== MetreCAD - bridge to Metre Beton ===")
  (princ "\n  METRE     : select objects and export")
  (princ "\n  METREW    : window select and export")
  (princ "\n  METREALL  : export every matching object")
  (princ "\n  METREL    : pick one object, show its length")
  (princ "\n  METRESUM  : summary by layer")
  (princ (strcat "\n  Modes: " *mc-modes*))
  (princ (strcat "\n  Output: " (mc:file)))
  (princ)
)

;; Built-in caller supplies unique data and status files. Dynamic bindings prevent
;; a delayed response from being consumed by a later operation.
(defun mc:run (data status modes selection / *error* *mc-request-data* *mc-request-status* *mc-modes* *mc-output-handle*)
  (setq *mc-request-data* data *mc-request-status* status *mc-modes* modes)
  (defun *error* (msg / fh)
    (if *mc-output-handle* (progn (close *mc-output-handle*) (setq *mc-output-handle* nil)))
    (if (setq fh (open status "w")) (progn (write-line "FAIL|CANCELLED" fh) (close fh)))
    (if msg (prompt (strcat "\n[MetreCAD] " msg))) (princ))
  (if (= selection "current") (c:METRESEL) (c:METRE)) (princ))
(setq *mc-bridge-version* 3)
(princ (strcat "\n[MetreCAD] loaded. Modes: " *mc-modes*))
(princ)
