# Audit frontend và CMS Full Form

## Baseline Option C · 05/12/2026

Route và quyền đối chiếu lại ở shell, People, báo cáo và Nest. Không tìm thấy Tasks hoặc global search trong route/controller hiện hành. Bốn ảnh Option C chưa có ở `docs/ui-reference`. Workspace tiếp tục thiếu Git metadata. Typecheck, production build và 10 unit test đạt trước triển khai. Repo hiện có Playwright Chromium/Edge, không có script lint. Baseline ảnh dùng lại bộ chụp fixture của đợt trước trong `.local/playwright/screenshots`. Đợt này ghi ảnh vào thư mục riêng.

Đọc nguồn mẫu `components/cmsfullform/layout.tsx`, `sidebar.tsx`, `top-nav.tsx`, `components/ui/table.tsx`, `app/globals.css` và manifest để đối chiếu pattern. Rail theo mô-đun sẽ thay phần sidebar liệt kê toàn bộ mục. Drawer và bảng tiếp tục dùng primitive React/HTML sẵn có. Rủi ro kiểm trước là link theo role, focus, tiếp tục filter/phân trang khi mở panel và bản nháp đang sửa.

03/12/2026. Đọc README, frontend/AGENTS, Next.js cục bộ, thiết kế A3, kiến trúc, sitemap, bảo mật và tiêu chuẩn phát triển. Entry points là frontend/app/layout.tsx, layout Hub/Teacher, next.config.ts (proxy V1/V2), backend/src/main.ts (Nest) và MySQL. Workspace không có Git metadata, PRD gốc hay Brand Strategy tìm được. Không thấy LICENSE, NOTICE hay trường license trong template. Metadata “OpenSource CMS” không phải điều khoản cấp phép. Chỉ tham chiếu pattern từ mã, không chạy script mẫu hay nhập mã, ảnh và tài sản.

| Route | Tính năng và tích hợp | Quyền |
|---|---|---|
| /, /vi, /en và trang con | V1 public config và intake, catalog địa phương hóa, consent, mã tiếp nhận | Public theo cờ demo/intake |
| /login, /hub, /teacher | Login/CSRF/logout/workspace V1, dashboard V2, KPI và agenda | Role theo session, Admin truy cập cả hai |
| /hub/leads[/id], /hub/trials[/id], /teacher/trials[/id] | Leads/trials/options V1, filter/page, tạo, phân công, tư vấn, đặt lịch, kết quả, convert | Manager/Tuyển sinh theo scope, Học vụ/Teacher đọc trial theo projection |
| /hub/students, /hub/parents, /hub/teachers và chi tiết, /teacher/profile[/id] | V1 People, lookup, quan hệ, lịch rảnh, ghi danh liên quan | Grants và projection từng vai trò |
| /hub/catalog, /hub/classes, /hub/enrollments, /teacher/classes và chi tiết | V1 programs, levels, classes, assignments và enrollment, roster và placement | Manager/Học vụ/Tuyển sinh theo grant, Teacher lớp được giao |
| /hub/schedule[/id], /teacher/schedule[/id] | V1 sessions, sinh lịch, đổi/hủy/dạy thay, học bù, điểm danh, ghi chú, history | Manager/Học vụ, Teacher được giao và writable |
| /hub/tuition-plans, /hub/invoices, /hub/payments và chi tiết | V2 giá, nháp/giảm/phát hành, ghi nhận/xác nhận/phân bổ | Manager/Finance theo grant |
| /hub/reports?section=… | V2 reports, cutoff, KPI, chart, drill-down | Section theo actor |
| /hub/accounts | Users V1 phân trang, đổi role/trạng thái, bảo vệ Admin cuối | Admin |

Admin hiện có hợp các grant theo backend/src/security.cjs và page guards. API client, Field, Select và Action hiện nằm trong CRM. Shared UI đã có page header, table/card, badge, feedback, pagination, filter sheet, agenda. Rủi ro gồm session/scope, deep link, focus, filter/page, version, idempotency, ngày VN, Decimal. Baseline npm test 9/9. Typecheck/build lỗi sẵn có do templates nằm trong glob TS và có alias/dependency riêng. Gốc và frontend không có script lint.

## Triển khai mẫu

| Nguồn trong frontend/templates | Bằng chứng |
|---|---|
| components/cmsfullform/layout.tsx | Flex h-screen, header 64 px, main tự cuộn và padding 12/24 px. Full 256 px, rail 64 px, hidden 0, polling 50 ms đọc window, chuyển 300 ms. |
| components/cmsfullform/sidebar.tsx | Tổ chức menu con nhiều cấp, full/rail/hidden, mở rộng khi hover. Mobile dưới 1024 px bằng JS, lớp desktop 60, backdrop 65, mobile 70. components/ui/sidebar.tsx là provider/Sheet riêng. |
| components/cmsfullform/top-nav.tsx, profile.tsx | Toggle, breadcrumb từ sm, tìm từ md, tên ở lg, avatar 32 px và dropdown 224 px. |
| app/dashboard-cms/page.tsx, components/dashboard-cms/index.tsx, overview-stats.tsx | Header/actions, stats 2/3/6 cột base/lg/xl, cặp lịch sử/hoạt động và thân 2:1 ở lg, gap 16/24 px. |
| components/dashboard-cms/recent-posts.tsx, publishing-schedule.tsx, content-chart.tsx, media-library.tsx, components/settings và auth | Bảng/list, lịch, panel, filter và biểu mẫu dữ liệu minh họa. |
| app/layout.tsx, app/globals.css, styles/globals.css, tailwind.config.js, components.json | Root dùng Inter latin, stylesheet app, next-themes class/light. styles CSS có bộ neutral/Geist khác chưa được root import. Tailwind 3 + animate, components.json trỏ nhầm config .ts. Global override utility và motion. |

| Token | Mẫu | Hoper trước | Hoper hợp nhất |
|---|---|---|---|
| Nền/mặt | Trắng, gray-50 210 40% 96% | #f7f8fa / #fff | #f7f9fc / #fff, chrome #f3f6fa |
| Chữ/muted | 222.2 84% 4.9% / 215.4 16.3% 46.9% | #242424 / #60646c | #17243a / #526079 |
| Primary | 222.2 47.4% 11.2% | #0666d9 | #0666d9 |
| Border/input/ring | 214.3 31.8% 91.4% / cùng giá trị / 222.2 84% 4.9% | #e5e7eb / #858b96 / #064eae | #dde5ef / #7d899b / #064eae |
| Dark/destructive | Nền dark 240 10% 3.9%, destructive light 0 84.2% 60.2%, dark 0 62.8% 30.6% | Light, semantic pairs | Light, semantic pairs |
| Chữ và radius | Inter latin, title 24/30, body 14, meta 12, stats 18/20, radius 8/6/4 px | Inter/system, 24 title, 28 KPI, 8/6 px | 24/30 title, 28 KPI, 8/6/12 px |
| Control, layout, motion | Button 36/40/44, rail/full 64/256, topbar 64, focus 2+2, 100/200/300ms | sidebar 232/56, header 56, 40/44 | sidebar 248/64, header 64, 40/44, focus 2+2, motion màu 150ms |

## Component tham chiếu

| Nguồn trong components | Props/variants, hành vi và áp dụng |
|---|---|
| cmsfullform/{layout,sidebar,top-nav,profile}.tsx | children, menu state, group, overlay/avatar. ADAPT chrome, REBUILD state/focus bằng React và dialog. |
| ui/{button,button-group,badge,card}.tsx | CVA default/secondary/destructive/outline/ghost/link, sm/lg/icon, Badge và Card Header/Content/Footer. ADAPT CSS. |
| ui/{input,input-group,label,textarea,field,form}.tsx | Native props, label, invalid, field group/orientation, react-hook-form. ADAPT field/error, REUSE Action. |
| ui/{checkbox,select,switch,radio-group,toggle,toggle-group}.tsx | Radix disabled/open/checked, Select trigger/item/portal. REBUILD các control cần dùng bằng HTML, radio/toggle NOT REQUIRED. |
| ui/{table,pagination,breadcrumb,tabs,separator}.tsx | Table parts và overflow, prev/next, aria-current, tab/state. ADAPT mật độ, REUSE semantic và route tabs. |
| ui/{dialog,alert-dialog,sheet,drawer,dropdown-menu,popover,tooltip,hover-card}.tsx | Radix portal/close/focus, Sheet side, Drawer Vaul, align/variant menu. REBUILD native modal, ADAPT account/tooltip, hover-card NOT REQUIRED. |
| ui/{alert,empty,skeleton,spinner,progress,toast,toaster,sonner,use-toast}.tsx | Alert default/destructive, Empty media/title/description, spinner/progress, Toast viewport/action. ADAPT trạng thái, REUSE live status, toast provider NOT REQUIRED. |
| ui/{calendar,accordion,collapsible,command,context-menu,menubar,navigation-menu,scroll-area,resizable}.tsx | DayPicker, Radix, cmdk, resize, REUSE agenda/disclosure Hoper, phần còn lại NOT REQUIRED. |
| ui/{chart,carousel,aspect-ratio,avatar,item,kbd,input-otp,slider}.tsx | Recharts, Embla, initials fallback, controls chuyên dụng. ADAPT avatar/KPI, phần còn lại NOT REQUIRED. |
| theme-* và hooks, dashboard, dashboard-cms, dashboard-saas, settings, auth, plugins, blank | Theme động, tooltip/toast hook, trang và dữ liệu demo. ADAPT bố cục card/form, demo/theme/plugin NOT REQUIRED. |

| Vùng | Hoper | Mẫu | Giải pháp | Ưu tiên | Rủi ro |
|---|---|---|---|---|---|
| Build | TS glob lấy mẫu | Config riêng | exclude, app-only include | P0 | Cao |
| Shell | Rail tự động | Toggle, drawer, group | Rail chủ động, focus, React state | P0 | Cao |
| Dashboard | KPI/queue API | Card/grid | Grid và hierarchy Hoper | P0 | Vừa |
| Controls | Style và JSX lặp | Primitive variants | Design tokens và primitive native | P0 | Cao |
| Bảng/forms | Main và filter mỗi module | Bảng/field mật độ cao | Page patterns chung, giữ API | P0 | Cao |
| Feedback | Inline, details | Alert/dialog/toast | Live status inline, modal native | P1 | Vừa |
| Accounts | Form liên tiếp | Settings panels | Panel + form group tiêu chuẩn | P1 | Vừa |

## Kiểm kê từng tệp UI

Đọc tĩnh 147 tệp mã, CSS và manifest trong cây mẫu. Bảng ghi các export chính, dependency và dấu hiệu hành vi từ mã. Nhóm trên giải thích mục đích và áp dụng cho Hoper.

Các import ngoài không khai báo trực tiếp trong manifest mẫu gồm `@radix-ui/react-accordion`, `@radix-ui/react-alert-dialog`, `@radix-ui/react-aspect-ratio`, `@radix-ui/react-collapsible`, `@radix-ui/react-context-menu`, `@radix-ui/react-dialog`, `@radix-ui/react-hover-card`, `@radix-ui/react-menubar`, `@radix-ui/react-navigation-menu`, `@radix-ui/react-popover`, `@radix-ui/react-progress`, `@radix-ui/react-radio-group`, `@radix-ui/react-scroll-area`, `@radix-ui/react-toast`, `@radix-ui/react-toggle`, `@radix-ui/react-toggle-group`, `@radix-ui/react-tooltip`, `cmdk`, `embla-carousel-react`, `input-otp`, `react-day-picker`, `react-hook-form`, `react-resizable-panels`, `sonner`, `vaul`. Do đó một phần catalog mẫu không tự build được chỉ từ manifest được đưa vào.

| Tệp trong components/ui | API/exports chính | Dependency ngoài | Dấu hiệu từ mã | Áp dụng |
|---|---|---|---|---|
| accordion.tsx | Accordion, AccordionItem, AccordionTrigger, AccordionContent | react, @radix-ui/react-accordion, lucide-react | data-state, primitive props/ref | REUSE |
| alert-dialog.tsx | AlertDialog, AlertDialogPortal, AlertDialogOverlay, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogFooter | react, @radix-ui/react-alert-dialog | data-state, responsive, primitive props/ref | REBUILD |
| alert.tsx | Alert, AlertTitle, AlertDescription | react, class-variance-authority | aria/label, CVA, primitive props/ref | ADAPT |
| aspect-ratio.tsx | AspectRatio | @radix-ui/react-aspect-ratio | base CSS/hook | NOT REQUIRED |
| avatar.tsx | Avatar, AvatarImage, AvatarFallback | react, @radix-ui/react-avatar | primitive props/ref | ADAPT |
| badge.tsx | Badge, badgeVariants | react, class-variance-authority | focus/key, CVA | ADAPT |
| breadcrumb.tsx | Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbEllipsis | react, @radix-ui/react-slot, lucide-react | aria/label, responsive, primitive props/ref | ADAPT |
| button-group.tsx | ButtonGroup, ButtonGroupSeparator, ButtonGroupText, buttonGroupVariants | @radix-ui/react-slot, class-variance-authority | aria/label, focus/key, CVA, primitive props/ref | ADAPT |
| button.tsx | Button, buttonVariants | react, @radix-ui/react-slot, class-variance-authority | focus/key, responsive, CVA, primitive props/ref | ADAPT |
| calendar.tsx | Calendar, CalendarDayButton | react, lucide-react, react-day-picker | aria/label, focus/key, responsive, primitive props/ref | REUSE |
| card.tsx | Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent | react | primitive props/ref | ADAPT |
| carousel.tsx | CarouselApi, Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext | react, embla-carousel-react, lucide-react | aria/label, focus/key, primitive props/ref | NOT REQUIRED |
| chart.tsx | ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartStyle | react, recharts | primitive props/ref | NOT REQUIRED |
| checkbox.tsx | Checkbox | react, @radix-ui/react-checkbox, lucide-react | data-state, focus/key, primitive props/ref | REBUILD |
| collapsible.tsx | Collapsible, CollapsibleTrigger, CollapsibleContent | @radix-ui/react-collapsible | base CSS/hook | REUSE |
| command.tsx | Command, CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem | react, @radix-ui/react-dialog, cmdk, lucide-react | data-state, primitive props/ref | NOT REQUIRED |
| context-menu.tsx | ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuCheckboxItem, ContextMenuRadioItem, ContextMenuLabel | react, @radix-ui/react-context-menu, lucide-react | data-state, focus/key, primitive props/ref | NOT REQUIRED |
| dialog.tsx | Dialog, DialogPortal, DialogOverlay, DialogClose, DialogTrigger, DialogContent, DialogHeader | react, @radix-ui/react-dialog, lucide-react | aria/label, data-state, focus/key, responsive, primitive props/ref | REBUILD |
| drawer.tsx | Drawer, DrawerPortal, DrawerOverlay, DrawerTrigger, DrawerClose, DrawerContent, DrawerHeader | react, vaul | responsive, primitive props/ref | REBUILD |
| dropdown-menu.tsx | DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuRadioItem, DropdownMenuLabel | react, @radix-ui/react-dropdown-menu, lucide-react | data-state, focus/key, primitive props/ref | REBUILD |
| empty.tsx | Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent, EmptyMedia | class-variance-authority | responsive, CVA, primitive props/ref | ADAPT |
| field.tsx | Field, FieldLabel, FieldDescription, FieldError, FieldGroup, FieldLegend, FieldSeparator | react, class-variance-authority | aria/label, data-state, CVA, primitive props/ref | ADAPT |
| form.tsx | useFormField, Form, FormItem, FormLabel, FormControl, FormDescription, FormMessage | react, @radix-ui/react-label, @radix-ui/react-slot, react-hook-form | aria/label, primitive props/ref | NOT REQUIRED |
| hover-card.tsx | HoverCard, HoverCardTrigger, HoverCardContent | react, @radix-ui/react-hover-card | data-state, primitive props/ref | NOT REQUIRED |
| input-group.tsx | InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupInput, InputGroupTextarea | react, class-variance-authority | aria/label, data-state, focus/key, responsive, CVA, primitive props/ref | ADAPT |
| input-otp.tsx | InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator | react, input-otp, lucide-react | aria/label, primitive props/ref | NOT REQUIRED |
| input.tsx | Input | react | focus/key, primitive props/ref | ADAPT |
| item.tsx | Item, ItemMedia, ItemContent, ItemActions, ItemGroup, ItemSeparator, ItemTitle | react, @radix-ui/react-slot, class-variance-authority | aria/label, focus/key, responsive, CVA, primitive props/ref | ADAPT |
| kbd.tsx | Kbd, KbdGroup | native/local | primitive props/ref | NOT REQUIRED |
| label.tsx | Label | react, @radix-ui/react-label, class-variance-authority | CVA, primitive props/ref | ADAPT |
| menubar.tsx | Menubar, MenubarMenu, MenubarTrigger, MenubarContent, MenubarItem, MenubarSeparator, MenubarLabel | react, @radix-ui/react-menubar, lucide-react | data-state, focus/key, primitive props/ref | NOT REQUIRED |
| navigation-menu.tsx | navigationMenuTriggerStyle, NavigationMenu, NavigationMenuList, NavigationMenuItem, NavigationMenuContent, NavigationMenuTrigger, NavigationMenuLink | react, @radix-ui/react-navigation-menu, class-variance-authority, lucide-react | aria/label, data-state, focus/key, responsive, CVA, primitive props/ref | NOT REQUIRED |
| pagination.tsx | Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious | react, lucide-react | aria/label, primitive props/ref | ADAPT |
| popover.tsx | Popover, PopoverTrigger, PopoverContent | react, @radix-ui/react-popover | data-state, primitive props/ref | NOT REQUIRED |
| progress.tsx | Progress | react, @radix-ui/react-progress | primitive props/ref | NOT REQUIRED |
| radio-group.tsx | RadioGroup, RadioGroupItem | react, @radix-ui/react-radio-group, lucide-react | focus/key, primitive props/ref | NOT REQUIRED |
| resizable.tsx | ResizablePanelGroup, ResizablePanel, ResizableHandle | lucide-react, react-resizable-panels | focus/key, primitive props/ref | NOT REQUIRED |
| scroll-area.tsx | ScrollArea, ScrollBar | react, @radix-ui/react-scroll-area | primitive props/ref | NOT REQUIRED |
| select.tsx | Select, SelectGroup, SelectValue, SelectTrigger, SelectContent, SelectLabel, SelectItem | react, @radix-ui/react-select, lucide-react | data-state, focus/key, primitive props/ref | REBUILD |
| separator.tsx | Separator | react, @radix-ui/react-separator | primitive props/ref | NOT REQUIRED |
| sheet.tsx | Sheet, SheetPortal, SheetOverlay, SheetTrigger, SheetClose, SheetContent, SheetHeader | react, @radix-ui/react-dialog, class-variance-authority, lucide-react | aria/label, data-state, focus/key, responsive, CVA, primitive props/ref | REBUILD |
| sidebar.tsx | Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupAction, SidebarGroupContent, SidebarGroupLabel | react, @radix-ui/react-slot, class-variance-authority, lucide-react | aria/label, data-state, focus/key, responsive, CVA, primitive props/ref | REBUILD |
| skeleton.tsx | Skeleton | native/local | base CSS/hook | ADAPT |
| slider.tsx | Slider | react, @radix-ui/react-slider | focus/key, primitive props/ref | NOT REQUIRED |
| sonner.tsx | Toaster | next-themes, sonner | primitive props/ref | NOT REQUIRED |
| spinner.tsx | Spinner | lucide-react | aria/label, primitive props/ref | ADAPT |
| switch.tsx | Switch | react, @radix-ui/react-switch | data-state, focus/key, primitive props/ref | REBUILD |
| table.tsx | Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell | react | aria/label, data-state, primitive props/ref | ADAPT |
| tabs.tsx | Tabs, TabsList, TabsTrigger, TabsContent | react, @radix-ui/react-tabs | data-state, focus/key, primitive props/ref | ADAPT |
| textarea.tsx | Textarea | react | focus/key, primitive props/ref | ADAPT |
| toast.tsx | ToastProps, ToastActionElement, ToastProvider, ToastViewport, Toast, ToastTitle, ToastDescription | react, @radix-ui/react-toast, class-variance-authority, lucide-react | data-state, focus/key, responsive, CVA, primitive props/ref | ADAPT |
| toaster.tsx | Toaster | native/local | base CSS/hook | ADAPT |
| toggle-group.tsx | ToggleGroup, ToggleGroupItem | react, @radix-ui/react-toggle-group, class-variance-authority | primitive props/ref | NOT REQUIRED |
| toggle.tsx | Toggle, toggleVariants | react, @radix-ui/react-toggle, class-variance-authority | data-state, focus/key, responsive, CVA, primitive props/ref | NOT REQUIRED |
| tooltip.tsx | Tooltip, TooltipTrigger, TooltipContent, TooltipProvider | react, @radix-ui/react-tooltip | data-state, primitive props/ref | ADAPT |
| use-mobile.tsx | useIsMobile | react | base CSS/hook | NOT REQUIRED |
| use-toast.ts | useToast, toast | react | base CSS/hook | NOT REQUIRED |
