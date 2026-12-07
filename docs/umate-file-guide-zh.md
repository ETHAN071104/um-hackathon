# UMate 逐文件讲解与 Live Demo 手卡

## 开场可以直接这样说

> UMate 是给马来亚大学同学用的校园互助工具。假设我写 Java 作业时遇到一个错误，却不知道该找谁。我可以把问题写在首页，系统会按技能和可帮忙状态找同学、发邀请。对方愿意帮忙，就能回复我。几位同学的答案会保留下来，我也可以请 AI 帮我整理重点。这个流程也可以用来找毕业项目建议、找 Hackathon 队友，或找时间和路线相合的拼车伙伴。

可以边讲边切换三个视角。

| 观众看到什么 | 背后发生什么 | 讲代码时打开 |
| --- | --- | --- |
| 发起人在 **Home** 写问题并确认 | React 收集资料，Java 检查请求、寻找合适的人并保存结果 | [Home.tsx](../frontend/src/umate/Home.tsx)、[RequestService.java](../backend/src/service/RequestService.java)、[MatchingEngine.java](../backend/src/service/MatchingEngine.java) |
| 帮手在 **For you** 接受邀请并回复 | Java 核对这个账号确实收到了该邀请，再更新状态、保存回复 | [ForYou.tsx](../frontend/src/umate/ForYou.tsx)、[RequestLifecycleService.java](../backend/src/service/RequestLifecycleService.java) |
| 发起人看原始答案、整理重点、结束请求 | AI 可以整理已提交的回答，Java 保存原始回答、摘要及最终状态 | [RequestView.tsx](../frontend/src/umate/RequestView.tsx)、[RequestSummaryService.java](../backend/src/service/RequestSummaryService.java)、[RequestFileStore.java](../backend/src/repository/RequestFileStore.java) |

**UMate** 是现场要打开的界面，**Retriever** 是同一个项目里 Java 后端和早期界面沿用的名字。可以把前端理解为操作画面、API 理解为前端向 Java 递单的入口、TXT 快照理解为系统重启后用来恢复资料的存档。

## Live Demo 账号与密码

以下都是以学号登录的虚构学生账号，已写入示范 TXT。**12 个账号共用密码 `RetrieverDemo!25`**。同一个账号可以在不同请求中当发起人或帮手。表中的角色是演示分工。

| 学号 | 界面姓名 | 现场可以展示什么 |
| --- | --- | --- |
| `DEMO-101` | Demo Requester | 主操作账号。在 **Home** 发需求、看回复、生成摘要、结案，以及确认队友或拼车伙伴。 |
| `DEMO-102` | Demo Helper A | Java 主匹配，适合回复断点与排查建议。也是 Code review 候选。 |
| `DEMO-103` | Demo Helper B | Academic 场景的毕业项目（FYP）指导。 |
| `DEMO-104` | Demo Helper C | 可演示 Hackathon Developer 和同路线拼车。到 **For you** 点 **Interested**，再由发起人确认。 |
| `DEMO-105` | Demo Aira Lin | Java 后备匹配，展示主匹配人数不足时补位。也是 Code review 候选。 |
| `DEMO-106` | Demo Ben Liew | 有 Java 和 Code review 标签，预设勿扰。可在 **Me** 翻出这个设定，解释系统为何先跳过他。 |
| `DEMO-107` | Demo Citra Lau | Academic 场景的 FYP 指导，也可示范 Statistics 标签。 |
| `DEMO-108` | Demo Dani Ng | 能力资料尚未确认，预设不可帮忙。到 **Me → Set up your capability profile** 可以展示填写和确认资料。 |
| `DEMO-109` | Demo Erin Koh | FYP 指导候选，也是同方向、时间相交的拼车候选。 |
| `DEMO-110` | Demo Farah Lim | Code review 四人池中的额外候选，也可展示 Designer 偏好与反方向路线。 |
| `DEMO-111` | Demo Hari Lo | 另一位有参加意愿的线下 Hackathon Developer。 |
| `DEMO-112` | Demo Iman Lee | Java 主匹配，适合回复输入验证和测试建议。也是 Code review 候选。 |

名单、技能、密码和初始偏好来自 [DemoSeeder.java](../backend/src/service/DemoSeeder.java)。每次把示范数据复制到新的临时目录，就会回到相同起点。新注册的账号使用你当场设定的密码。

### 演示启动

从仓库根目录，在第一个终端运行。两份 TXT 已填好。登录 `DEMO-101` 后，可以先到 **Your requests** 打开已结案示例 **[Demo] Plan a peer tutoring session**。Java 重启时用同一个终端，保留这两个 TXT 路径。

```sh
umate_demo_dir="$(mktemp -d "${TMPDIR:-/tmp}/umate-demo.XXXXXX")"
cp demo-data/students.txt demo-data/requests.txt "$umate_demo_dir/"
export RETRIEVER_STUDENT_FILE="$umate_demo_dir/students.txt"
export RETRIEVER_REQUEST_FILE="$umate_demo_dir/requests.txt"
bash backend/dev.sh start
```

第二个终端也从仓库根目录开始。依赖已安装时可直接运行第二行。

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

打开 [UMate](http://localhost:5173/umate.html#/home)。开四个新的标签页，分别登录 `DEMO-101`、`DEMO-102`、`DEMO-105`、`DEMO-112`。如果复制标签页时沿用了登录状态，在该页点击 **Switch account in this tab**。

### 现场主线

1. **发问题** · 用 `DEMO-101` 在 **Home** 先选 **Tech**，输入下面的英文题目，再按 **Find people**。标题填 `Debug a Java CSV report crash`，把 **Java** 设为唯一必要技能，然后按 **Confirm and find matches**。全新数据会产生三份邀请，`DEMO-102`、`DEMO-112` 属于主匹配，`DEMO-105` 属于后备匹配。
2. **收邀请和答复** · 切到三位帮手的 **For you**。展示未读通知，打开对应邀请，点 **Accept**，每人填一条不同的 **Your answer**，再按 **Send answer**。页面会在可见时轮询，也可以主动刷新。
3. **看结果和结案** · 回到发起人的 **Home → Your requests**，打开同一个请求并展示三条原始回复。AI 可用时按 **Generate AI summary**，显示 **Collective Wisdom** 及匿名出处 R1、R2、R3。然后按 **Mark as resolved**。使用手动流程时可以直接讲原始回复并结案。
4. **展示存档** · 结束 Java 进程后，在同一终端再次运行 `bash backend/dev.sh start`。刷新并重新登录，再打开请求，展示原始回复与已结案状态。若先前生成了摘要，摘要也会一并恢复。

**英文问题**

> My Java command-line app crashes with a NullPointerException when I call printReport() after parsing a CSV file. I need someone experienced with Java debugging to help trace the null value and suggest a fix. Java is the only essential skill.

| 帮手 | 可复制的英文回复 |
| --- | --- |
| `DEMO-102` | Read the stack trace and put a breakpoint at the first line in printReport that dereferences an object. Inspect which reference is null. |
| `DEMO-105` | Check whether the CSV parser returns null for a blank field or a missing row. Add a test with one incomplete row and validate it before building the report. |
| `DEMO-112` | Once you identify a required value, reject invalid rows with a clear validation message. If a field is genuinely optional, handle it explicitly and add a regression test. |

### 想加演的分支

| 功能 | 怎么操作 |
| --- | --- |
| Academic | 在发起人页选 **Academic**，填主题 `FYP preparation`，必要技能填 `FYP guidance`。切到 `DEMO-103` 的 **For you** 看邀请。`DEMO-107`、`DEMO-109` 也有 FYP 标签。 |
| Hackathon Team | 选 **Team** 下的 Hackathon Team，活动 `Campus Hack Day`，日期 `2030-05-20`，角色 `Developer`，选线下。在 `DEMO-104` 点 **Interested**，发起人刷新 **Request activity** 再点 **Confirm collaboration**，然后可关闭招募。 |
| Ride Sharing | 选 **Team** 下的 Ride Sharing，日期 `2030-05-20`，时间 `09:00–09:30`，路线 **UM Main Gate → Universiti LRT**。由 `DEMO-104` 点 **Interested**，发起人确认后，两边都能在 **Connections** 看到约定路线和重叠时段。 |
| 拒绝与补配 | 新建 **Tech** 请求，唯一必要技能填 `Code review`。候选是 `DEMO-102`、`DEMO-105`、`DEMO-110`、`DEMO-112`。先查看哪三位实际拿到邀请，让其中一位点 **Pass**，再由发起人点 **Need more help**，观察原本没获邀的人收到补发邀请。 |
| AI 即时处理 | Java 启动前按 README 加载 OpenRouter 配置。用 `curl -fsS http://127.0.0.1:8080/api/ai/status` 确认返回 `"configured":true`，再用虚构资料试跑所需的功能。试请求分类时，首页先保持类别未选，直接输入问题并点 **Find people**，再审核建议。也可展示能力档案建议和多条回复摘要。 [AI 启动与验证说明](../README.md#configure-openrouter-and-verify-live-ai) |

## 逐文件索引

以项目根目录为起点。源码、测试、配置、资料和视频素材按相对路径查找。依赖、编译缓存和渲染产物按目录说明。提交 ZIP 中的同名文件对应这里的源码与文档。

### 根目录、演示数据和提交材料

| 文件 | 用途 |
| --- | --- |
| `.gitignore` | 定义 Git 应忽略的本机设置、运行数据、安装依赖与编译产物。 |
| `README.md` | 项目入口说明，包括运行环境、启动、演示账号、AI 配置和测试命令。 |
| `backend/dev.sh` | 一处执行 Java 编译、启动、写入示范账号、运行各阶段测试。 |
| `backend/data/.gitkeep` | 让空的后端数据目录也可以随项目分发。 |
| `demo-data/students.txt` | 已填好的版本化学生档案，含 12 位虚构学生。 |
| `demo-data/requests.txt` | 已填好的版本化请求档案，含一条已结案的 Academic 求助、它的邀请与原始答复。演示新增记录会写入临时副本。 |
| `submission/GXX_TX_UMate.docx` | 供小组补齐提交资料的可编辑 Word 报告。 |
| `submission/GXX_TX_UMate.zip` | 提交用压缩包，包含应用前后端源码、测试、说明和示范 TXT 模板。 |
| `docs/umate-file-guide-zh.md` | 本讲解稿，包含逐文件索引、账号表和可照做的演示手卡。 |

### Java 后端入口与 API · `backend/src/`

| 文件 | 用途 |
| --- | --- |
| `Main.java` | Java 程序入口。决定运行 seeder 还是启动 HTTP 服务，接好服务、数据目录和设定。 |
| `controller/ApiController.java` | 接收浏览器的请求，识别 URL 和 HTTP 方法，转给对应控制器，并统一输出错误。 |
| `controller/AccountController.java` | 处理注册、登录、登出、读取或修改账号资料和可帮忙状态。 |
| `controller/CapabilityJson.java` | 把能力档案及档案建议转换成前端能读取的 JSON。 |
| `controller/OnboardingController.java` | 接收 AI 分析、手动自评、确认与放弃档案建议的操作。 |
| `controller/RequestController.java` | 接收分类、提交、查看已保存请求和匹配结果，以及更新协作偏好的操作。 |
| `controller/LifecycleController.java` | 接收收件箱、已读、接受、婉拒、回复、补配、摘要、结案和确认协作等操作。 |

### Java 业务规则 · `backend/src/service/`

| 文件 | 用途 |
| --- | --- |
| `AccountService.java` | 检查注册资料、验证密码、更新个人资料，并把修改可靠地保存下来。 |
| `DemoSeeder.java` | 建立 12 个虚构账号、共用密码、预设技能和协作偏好，跳过已存在的学号。 |
| `LifecyclePolicy.java` | 规定待处理邀请的有效期、每位帮手的活跃邀请上限和每个请求的总尝试次数。 |
| `ManualProfile.java` | 把学生在手动自评表选择的等级和技能转成一份档案建议。 |
| `MatchingEngine.java` | 检查候选人条件，先找主匹配再找后备。同梯级优先分配给最近负担较少的人，同负担时用 Fisher–Yates 洗牌。 |
| `OnboardingService.java` | 管理能力档案完整流程，包括 AI 或手动建议、有效期、确认与存档。 |
| `PasswordHasher.java` | 用带盐的 PBKDF2 计算和验证密码衍生值，供账号系统使用。 |
| `RequestClassifier.java` | 调用 AI 生成可编辑请求草稿，验证结果并管理草稿的归属与时效。 |
| `RequestLifecycleService.java` | 管理邀请的读、接、拒、撤，记录回复或双方确认，处理补配、结束请求及到期。 |
| `RequestService.java` | 将已确认的请求、匹配结果和邀请一起写入请求存档，并提供读取与生命周期交易入口。 |
| `RequestSummaryService.java` | 用已保存的原始回答生成摘要，校验匿名出处，并处理摘要来源是否已经更新。 |
| `ai/AiConfiguration.java` | 从 Java 环境读取 AI 服务地址、模型及凭据配置，并验证设置。 |
| `ai/AiProvider.java` | 规定 Java 业务层可以向 AI 服务请求哪些操作。 |
| `ai/AiProfileOutput.java` | 检查 AI 回传的能力分数、技能标签、理由及摘要，转换成档案数据。 |
| `ai/OpenAiProvider.java` | 执行兼容 OpenAI 接口的 HTTPS 调用，处理超时、响应上限和结构化回传。也支持项目配置的 OpenRouter。 |
| `ai/ProfilePrompt.java` | 定义能力分析的提示词、评分说明与 JSON 格式。 |
| `ai/RequestPrompt.java` | 定义请求分类的提示词与 JSON 格式，让 AI 提取类别、标题、技能及适用字段。 |
| `ai/SummaryPrompt.java` | 定义回复汇总的提示词、结构和匿名引用要求。 |

### Java 数据对象 · `backend/src/model/`

| 文件 | 用途 |
| --- | --- |
| `AcademicRequest.java` | 学业求助，定义 Academic 类别的主匹配及后备条件。 |
| `CapabilityProfile.java` | 保存技术、学业、校园协作三个分数，以及技能、来源、确认信息及时间。 |
| `ClassificationSource.java` | 标记请求草稿来自 AI 辅助还是手动填写。 |
| `CollaborationConnection.java` | 记录一次已得到双方确认的组队或拼车关系。 |
| `CollaborationMode.java` | 表示线下、远程或都可，并判断两人模式能否兼容。 |
| `CollaborationPreferences.java` | 保存学生自愿开放的组队或拼车偏好，判断日期、角色、路线与时段是否相合。 |
| `CommittedRequest.java` | 把一条已提交请求、匹配结果、提交编号和当前活动记录装在一起。 |
| `CompanionRequest.java` | 校园协作请求，按组队或拼车分别判断资格。 |
| `CompanionType.java` | 列出协作的两个子类别，Hackathon Team 和 Ride Sharing。 |
| `HelpRequest.java` | 三类请求的共同父类，保存通用信息与状态，并按类别建立实际请求对象。 |
| `Invitation.java` | 记录谁收到哪一条邀请、匹配层级、已读时间，并检查接受、拒绝等状态转换。 |
| `InvitationStatus.java` | 列出邀请可能处于的状态，例如待处理、已接受、已拒绝、已回复、已过期。 |
| `MatchResult.java` | 保存候选人数、主或后备层级、选中记录和满额、部分匹配或零匹配结果。 |
| `MatchingPolicy.java` | 集中定义匹配版本、分数门槛、匹配人数与最近分配统计范围。 |
| `MeetingArea.java` | 列出拼车可选择的公开校园地点及其显示名称。 |
| `PasswordCredential.java` | 保存密码衍生算法的迭代次数、盐值和衍生值。 |
| `ProfileProposal.java` | 保存待确认的能力档案建议、拥有者和时效。 |
| `ProfileSource.java` | 标记能力档案来自 AI、手动自评、演示数据或其他兼容来源。 |
| `RequestCategory.java` | 定义 Technical、Academic、Companion 三种请求及其显示文字。 |
| `RequestForm.java` | 保存表单字段，并按请求种类检查哪些内容必须填写。 |
| `RequestLifecycle.java` | 汇总一个请求关联的邀请、回复、摘要和协作关系，并维持各记录之间的一致性。 |
| `RequestStatus.java` | 列出请求状态，例如开放、已匹配、进行中、已解决、取消或过期。 |
| `RequestSummary.java` | 保存 AI 摘要、重点、行动步骤及作为来源的原始回复编号。 |
| `SkillTags.java` | 统一技能标签的格式，处理解析、查找与比较。 |
| `Student.java` | 表示一位学生，带学号、姓名、专业、年级、可帮忙状态、能力及偏好。 |
| `StudentResponse.java` | 表示一份帮手回复，并检查正文长度与有效内容。 |
| `TechnicalRequest.java` | 技术求助，定义 Technical 类别的主匹配及后备条件。 |
| `UserSession.java` | 记录已登录学生的会话、登录时间和到期时间。 |

现场解释面向对象时，可以打开 `HelpRequest.java` 和三个子类。Java 用同一个方法询问「这位候选人合适吗」，具体的请求对象决定该检查 Java 技能、FYP 能力、组队角色，还是拼车路线与时间。

### Java 存档、工具、错误 · `backend/src/`

| 文件 | 用途 |
| --- | --- |
| `repository/RequestFileStore.java` | 从版本化 TXT 恢复请求及活动记录，并保存更新后的快照。 |
| `repository/RequestRepository.java` | 在内存管理请求数组和记录数，可按请求、拥有者或提交编号查找。 |
| `repository/SessionRepository.java` | 用内存数组管理登录凭证，发放、检查、清理过期会话及登出。 |
| `repository/SnapshotFile.java` | 提供 TXT 共用的文件锁与原子替换，让程序保存完新内容才替换旧快照。 |
| `repository/StudentFileStore.java` | 读写学生 TXT 格式，兼容已存在的旧版本学生档案。 |
| `repository/StudentRepository.java` | 在内存管理学生数组及记录数，支持新增、查找和替换资料。 |
| `util/Json.java` | 提供 Java 项目自写的 JSON 解析、字段读取和转义工具。 |
| `util/LifecycleJson.java` | 把邀请、回复、活动状态、摘要和连接转换为 API 或存档使用的 JSON。 |
| `util/PeerText.java` | 提供同学之间可见文本的整理与遮盖规则。 |
| `util/RequestJson.java` | 解析和输出请求表单、分类结果及技能列表的 JSON。 |
| `util/Validation.java` | 提供共用的必填文本与字符校验。 |
| `exception/AiException.java` | 表示 AI 服务或返回内容处理失败，并供 API 区分错误原因。 |
| `exception/AuthenticationException.java` | 表示登录凭据不符或会话失效。 |
| `exception/DataPersistenceException.java` | 表示应用读取、锁定或保存资料时遇到问题。 |
| `exception/DuplicateRecordException.java` | 表示尝试建立重复记录，例如使用已经注册的学号。 |
| `exception/InvalidInputException.java` | 表示输入资料缺失、格式不符或超出允许范围。 |
| `exception/LifecycleException.java` | 表示邀请或请求目前的状态不允许所选操作。 |
| `exception/ProfileProposalException.java` | 表示能力建议失效、忙碌、冷却或其他无法完成的建议操作。 |
| `exception/RecordNotFoundException.java` | 表示指定或当前账号可访问的记录找不到。 |
| `exception/RepositoryFullException.java` | 表示固定容量的存储数组已满。 |

### 后端测试 · `backend/tests/`

| 文件 | 用途 |
| --- | --- |
| `PhaseOneTests.java` | 基础 Java 模型、分类、数组和 TXT 行为测试。 |
| `PhaseTwoTests.java` | 注册、密码、登录会话、个人资料及保存故障的 Java 测试。 |
| `PhaseTwoHttpTests.java` | 从 HTTP 入口验证账号、授权、登出、重复输入和保存失败。 |
| `PhaseThreeTests.java` | 验证能力档案、手动评估、建议确认及 AI 输出检查。 |
| `PhaseThreeProviderTests.java` | 用本地 HTTPS 模拟服务测试 AI 传输与输出校验，覆盖档案、请求分类和摘要。 |
| `PhaseFourTests.java` | 验证各类匹配条件、主后备分配、公平规则和请求存档。 |
| `PhaseFourHttpTests.java` | 从 HTTP 验证分类草稿归属、重复提交处理、匹配隐私、偏好和手动途径。 |
| `PhaseFiveTests.java` | 验证邀请、回复、补配、摘要与协作状态。 |
| `PhaseFiveHttpTests.java` | 从 HTTP 验证个人收件箱、回复权限、过期、摘要和结案。 |

### React 前端配置与入口 · `frontend/`

| 文件 | 用途 |
| --- | --- |
| `index.html` | 早期 Retriever 界面的网页入口，对应浏览器地址 `/`。 |
| `umate.html` | UMate 的网页入口，对应 `/umate.html`。 |
| `package.json` | 声明 React、TypeScript、Vite 版本和启动、构建命令。 |
| `package-lock.json` | 锁住 npm 依赖及间接依赖的实际版本，供 `npm ci` 安装。 |
| `tsconfig.json` | 设置 TypeScript 的检查范围、模块和 JSX 规则。 |
| `vite.config.ts` | 配置两个网页入口、运行端口和发往 Java 的 `/api` 代理。 |
| `src/main.tsx` | 启动早期 Retriever 的 React 入口并接上登录状态。 |
| `src/App.tsx` | 早期 Retriever 的页面路由与登录框架，包括诊断页和邀请通知。 |
| `src/styles.css` | 前端基础样式和早期 Retriever 页面的视觉规则。 |

### 现场使用的 UMate 界面 · `frontend/src/umate/`

| 文件 | 用途 |
| --- | --- |
| `main.tsx` | 挂载 UMate 的 React 应用与共用的身份状态。 |
| `UmateApp.tsx` | 管理登录、注册和登录后页面切换，把收件箱资料交给相关页面。 |
| `Home.tsx` | 提供首次提问、审核草稿、确认匹配、查看自己请求等首页操作。 |
| `ForYou.tsx` | 显示收到的邀请、未读状态和详情，可接受、拒绝、回复或表达协作意愿。 |
| `RequestView.tsx` | 发起人的请求详情。显示匹配状态、答复、摘要、补配、招募进度和结案动作。 |
| `Me.tsx` | 显示个人资料、能力档案、勿扰状态、偏好和有关页面的入口。 |
| `ui.tsx` | 提供共用导航、返回入口、路由函数、名字缩写和吉祥物资源等共用元素。 |
| `umate.css` | 定义 UMate 的颜色、字体、组件样式和桌面、手机布局。 |
| `mascot.jpg` | UMate 网页使用的吉祥物图像。 |

### 共用和早期界面组件 · `frontend/src/`

| 文件 | 用途 |
| --- | --- |
| `components/CapabilityDetails.tsx` | 显示能力分数、技能、来源、评分说明和可选的雷达图。 |
| `components/CollaborationFields.tsx` | 提供协作模式、路线、日期和时间等可复用字段。 |
| `pages/AccountForms.tsx` | 早期界面的登录、注册表单及错误反馈。 |
| `pages/CollaborationPage.tsx` | 让学生填写或关闭自己的组队和拼车偏好。 |
| `pages/ConnectionsPage.tsx` | 显示当前学生已经双方确认的协作关系。 |
| `pages/FindHelpPage.tsx` | 提供请求分类、手动输入、修改审阅及提交逻辑，UMate 首页也使用它的请求逻辑。 |
| `pages/FoundationPage.tsx` | 早期诊断页，用于确认前端能访问 Java 服务并读取请求类别。 |
| `pages/InvitationsPage.tsx` | 提供早期邀请页、贡献记录，以及 UMate 共用的邀请状态和操作逻辑。 |
| `pages/OnboardingPage.tsx` | 提供 AI 能力建议、手动自评、审阅及确认界面。 |
| `pages/RequestLifecyclePanel.tsx` | 提供请求活动、摘要等界面逻辑与共用组件。 |
| `pages/SavedRequestsPage.tsx` | 早期已保存请求清单和详情，提供 UMate 共用的请求读取逻辑和类别名称。 |
| `pages/StudentPages.tsx` | 早期学生首页与资料编辑页面，也供 UMate 的资料编辑流程使用。 |
| `services/api.ts` | 浏览器统一的 HTTP 客户端，定义账号、能力档案等数据类型和错误显示。 |
| `services/auth.tsx` | 管理当前标签页的登录、登录状态校验、登出与换账号。 |
| `services/lifecycle.ts` | 提供邀请、答复、摘要、结案和 Connections 的 API 类型与客户端方法。 |
| `services/matching.ts` | 提供请求详情、分类、匹配和协作偏好的 API 类型与客户端方法。 |
| `services/useVisiblePolling.ts` | 标签页可见时定时刷新，回到标签页时立即更新，也支持手动刷新。 |

### 浏览器测试 · `frontend/tests/`

| 文件 | 用途 |
| --- | --- |
| `phase2_browser.py` | 用浏览器检查注册、登录错误、多标签会话、刷新、到期与存档。 |
| `phase3_browser.py` | 检查能力档案分析、确认、手动流程和 AI 错误恢复，提供本地 HTTPS 测试服务。 |
| `phase4_browser.py` | 检查手动和 AI 请求、不同匹配结果、协作偏好、越权保护及重启。 |
| `phase5_browser.py` | 用多标签跑邀请、三条原始答复、摘要更新、补配、双方同意和重启恢复。 |
| `phase6_browser.py` | 从 UMate 入口走完整流程，覆盖档案、技术求助、两类协作、补配和重启；默认使用本地模拟 AI。 |

### 工程说明 · `docs/`

| 文件 | 用途 |
| --- | --- |
| `architecture.md` | 查系统架构、API、保存格式、状态变化、匹配条件和并发写入方式。 |
| `demo-storyboard.md` | 提供原始录制分镜、示范问题、台词和对应的代码画面。 |
| `fop-audit.md` | 对照 FOP 要求点出 Java 实际代码、测试和提交范围。 |
| `fop-diagrams.md` | 保存系统、类关系、匹配、邀请、摘要和存档等图的来源。 |
| `fop-project-report.md` | 项目书面报告，说明问题背景、需求、设计、实现、测试与社会目标。 |
| `phase-6-integration-report.md` | 记录从旧界面接入 UMate 后的功能对应、跨设备效果及验证。 |
| `phase-7-delivery.md` | 记录最终交付、测试结果、证据文件、打包范围和验收信息。 |

### 最终演示截图与图解 · `docs/phase-7-evidence/`

| 文件 | 画面内容 |
| --- | --- |
| `01-home.png` | 桌面首页与发问题入口。 |
| `02-login.png` | 学号与密码登录。 |
| `03-registration.png` | 注册表单与基础学生资料。 |
| `04-onboarding.png` | 新学生开始建立能力档案。 |
| `05-ai-profile.png` | AI 给出的档案建议供学生查看。 |
| `06-request-composer.png` | 写下自然语言求助问题。 |
| `07-request-review.png` | 确认前审核分类、标题与技能。 |
| `08-matching-result.png` | 请求的匹配结果与邀请信息。 |
| `09-unread-invitation.png` | 帮手在收件箱看到未读邀请。 |
| `10-response-submitted.png` | 帮手提交回复后的画面。 |
| `11-live-collective-wisdom.png` | AI 汇总及原始回复的匿名引用。 |
| `12-connections.png` | 已确认的校园协作关系。 |
| `13-invalid-login.png` | 凭据错误时的登录反馈。 |
| `14-generated-txt.png` | 运行后生成的 TXT 档案证据。 |
| `15-restored-after-restart.png` | 重启后重新打开已保存的请求。 |
| `16-team.png` | Hackathon 组队请求及协作画面。 |
| `mobile-home.png` | 手机尺寸下的首页。 |
| `mobile-foryou.png` | 手机尺寸下的邀请收件箱。 |
| `diagram-system.png` | 前端、Java、TXT 及 AI 之间的系统关系。 |
| `diagram-uml.png` | 主要 Java 类和三种请求子类的关系。 |
| `diagram-matching.png` | 筛选、主后备分层、分配和匹配结果。 |
| `diagram-invitation.png` | 发出邀请、接收、拒绝、回复或关闭的流程。 |
| `diagram-summary.png` | 原始回答到 AI 摘要及来源标记的流程。 |
| `diagram-persistence.png` | 从运行数据到 TXT，再到重启恢复的流程。 |

### 第六阶段界面改动前后 · `docs/`

左边的文件是对照基线，右边是集成后的版本，可以用同一行快速找到前后两张图。

| 截图用途 | `phase-6-visual-baseline/` | `phase-6-visual-after/` |
| --- | --- | --- |
| 桌面登录 | `umate-login-before-desktop.png` | `umate-login-after-desktop.png` |
| 手机登录 | `umate-login-before-mobile.png` | `umate-login-after-mobile.png` |
| 桌面首页 | `umate-home-before-desktop.png` | `umate-home-after-desktop.png` |
| 手机首页 | `umate-home-before-mobile.png` | `umate-home-after-mobile.png` |
| 桌面收件箱 | `umate-foryou-before-desktop.png` | `umate-foryou-after-desktop.png` |
| 手机收件箱 | `umate-foryou-before-mobile.png` | `umate-foryou-after-mobile.png` |
| 桌面个人页 | `umate-me-before-desktop.png` | `umate-me-after-desktop.png` |
| 手机个人页 | `umate-me-before-mobile.png` | `umate-me-after-mobile.png` |
| 进行中的请求 | `umate-request-open-before-desktop.png` | `umate-request-open-after-desktop.png` |
| 已解决的请求 | `umate-request-resolved-before-desktop.png` | `umate-request-resolved-after-desktop.png` |
| 组队画面 | `umate-team-before-desktop.png` | `umate-team-after-desktop.png` |

### 视频工程入口和文档 · `video/`

这部分用 React 和 Remotion 将旁白、实际录屏、代码和图解合成为比赛介绍影片。现场运行 UMate 时用前面的 Java 和 React 启动命令。

| 文件 | 用途 |
| --- | --- |
| `.gitignore` | 忽略视频依赖、缓存、导出成品和本地新增的成员媒体。 |
| `README.md` | 说明如何预览、选择不同剪辑、导出、接上真人配音以及核对输出。 |
| `package.json` | 声明 Remotion、React、字体、FFmpeg 相关依赖和制作命令。 |
| `package-lock.json` | 锁定视频工程 npm 依赖版本。 |
| `tsconfig.json` | 定义视频工程 TypeScript 与 JSX 检查规则。 |
| `out/.gitkeep` | 保留默认的空成品目录。 |
| `docs/audio-sources.md` | 说明背景音乐、效果和配音的来源及适用方式。 |
| `docs/chapter-story.md` | 记录第 7–9 章如何用异常、重启证据和结尾串成一段。 |
| `docs/chapters-07-09.md` | 记录第 7–9 章的早期制作、素材和产物。 |
| `docs/evidence.md` | 说明技术影片使用的源码片段、界面和异常证据。 |
| `docs/feature-driven.md` | 记录按产品功能组织的技术讲解版本。 |
| `docs/feature-narration.md` | 保存功能版技术讲解的英文旁白。 |
| `docs/full-video-script.md` | 含顺序、画面和口播的全片串场稿。 |
| `docs/introduction.md` | 解释项目介绍、团队成员画面和比赛赛道章节的制作。 |
| `docs/live-demo.md` | 记录实机演示章节的逐项验证、录屏、剪辑时间和导出方式。 |
| `docs/narration.md` | 归档技术讲解原版旁白。 |
| `docs/natural-pace.md` | 保存自然语速的技术讲解脚本、停留时长与画面安排。 |
| `docs/question-problem.md` | 记录第 2 章如何用学生求助场景引出问题，以及旁白与画面做法。 |
| `docs/report.md` | 初版技术视频的制作和验证报告。 |
| `docs/social-impact.md` | 记录社会影响、SDG 4 和 SDG 10 章节的资料及导出。 |
| `docs/storyboard.md` | 汇总全片分镜与比赛要求如何对应到各章节。 |
| `docs/technical-questions.md` | 记录技术讲解六个全屏问题、素材、提示点和全片时长分配。 |

### 视频源码 · `video/src/`

| 文件 | 用途 |
| --- | --- |
| `index.tsx` | 向 Remotion 注册全片、各个章节及可单独预览的剪辑。 |
| `asset-modules.d.ts` | 告诉 TypeScript 如何识别被导入的非代码素材。 |
| `audio/AudioLayers.tsx` | 把旁白、音乐、效果、演示录音和可用的讲者音轨按时间混合。 |
| `audio/defaults.json` | 保存默认音量、旁白来源和音乐、效果等开关。 |
| `components/Captions.tsx` | 根据片段和时间显示对应的字幕。 |
| `components/Code.tsx` | 显示带语法颜色、行号和重点的代码片段。 |
| `components/Diagrams.tsx` | 提供流程、类层级、数组、终端和模拟浏览器等讲解组件。 |
| `components/FullscreenQuestionTransition.tsx` | 将全屏问题卡与随后的画面衔接。 |
| `components/Motion.tsx` | 提供公共过渡曲线、时间映射及减少动效支持。 |
| `components/PresenterVideo.tsx` | 把可选的讲者画面放在时间轴指定的位置和尺寸。 |
| `components/ProgressiveCodeReveal.tsx` | 按讲解进度逐步展开代码和重点。 |
| `components/TeamMediaLayer.tsx` | 加入队伍介绍所需的成员影像。 |
| `compositions/Technical.tsx` | 把技术讲解与相关版本的画面、字幕、声音接成可以渲染的片段。 |
| `scenes/chapters/ChapterFrame.tsx` | 实现异常处理、存档验证和结尾场景。 |
| `scenes/chapters/exceptions.ts` | 列出影片会展示的错误案例及对应内容。 |
| `scenes/code/CodeScenes.tsx` | 制作后端入口、封装、继承、多态、数组和文件等早版技术场景。 |
| `scenes/demo/LiveDemo.tsx` | 按时间轴播放真实产品录屏，叠加功能标签和台词字幕。 |
| `scenes/demo/live-demo.css` | 设置实机演示章节的版面与标题样式。 |
| `scenes/features/FeatureFrame.tsx` | 搭建功能版技术讲解的场景框架。 |
| `scenes/features/NaturalFeatures.tsx` | 为自然语速版本安排每个技术主题的画面及证据。 |
| `scenes/features/T01VisualProof.tsx` | 展示第一个技术主题如何从真实界面连到架构图。 |
| `scenes/impact/SocialImpact.tsx` | 制作校园互助和永续发展目标的社会影响章节。 |
| `scenes/impact/social-impact.css` | 控制社会影响章节的图标、强调、字幕和版面。 |
| `scenes/implementation/ImplementationScenes.tsx` | 制作匹配、洗牌、AI 和前后端通信的场景。 |
| `scenes/intro/Introduction.tsx` | 制作产品介绍、成员与比赛赛道画面。 |
| `scenes/intro/introduction.css` | 控制项目介绍和队伍画面的布局与排版。 |
| `scenes/intro/QuestionProblem.tsx` | 制作学生找不到合适帮手的开场情境和转场。 |
| `scenes/intro/question-problem.css` | 控制问题章节的对话、图层与画面布局。 |
| `scenes/opening/OpeningReveal.tsx` | 生成从开场图形逐步展开 UMate 首页的画面。 |
| `scenes/opening/opening.css` | 控制影片开场及首页重现的视觉样式。 |
| `theme/editorial.css` | 提供章节标题、资料区与讲解画面的常用样式。 |
| `theme/features.css` | 提供功能讲解、代码和证据并排时使用的样式。 |
| `theme/theme.css` | 提供视频工程基础排版、配色和讲解组件样式。 |
| `theme/website-tokens.css` | 保存视频重现 UMate 网页外观时使用的颜色和字体等常量。 |

### 视频时间表和台词 · `video/src/timeline/`

| 文件 | 用途 |
| --- | --- |
| `chapter-clips.json` | 记录异常与存档章节各段浏览器、终端录屏的片段资料。 |
| `chapter-story-script.json` | 新版第 7–9 章的旁白原文。 |
| `chapter-story.json` | 新版第 7–9 章的播放顺序、字幕、时长和画面提示。 |
| `chapter-voice-timing.json` | 第 7–9 章原来版本的实测配音与字幕提示点。 |
| `chapters.json` | 第 7–9 章原来版本的画面时长和字幕时间表。 |
| `evidence.json` | 用于影片的真实源码摘录、行号与证据标识。 |
| `extended-error-voice.json` | 延长版错误章节的配音位置及字幕提示时间。 |
| `feature-voice-timing.json` | 按功能讲解版的旁白实际时间点。 |
| `features.json` | 按功能讲解版六个主题的场景配置。 |
| `introduction-script.json` | 产品介绍旁白、比赛赛道和团队资料。 |
| `introduction.json` | 项目介绍三个片段的时间、字幕和画面提示。 |
| `live-demo-script.json` | 实机演示 D01–D04 的旁白。 |
| `live-demo-shots.json` | 将实机录屏对应到剪辑时间、裁切、过渡和核验记录。 |
| `live-demo-titles.json` | 实机演示特定画面的功能标题显示配置。 |
| `live-demo.json` | 实机演示 D01–D04 的章节长度、旁白和字幕时间表。 |
| `natural-pace-script.json` | 自然语速技术版六段台词。 |
| `natural-pace.json` | 自然语速技术版的章节、画面步骤和字幕提示。 |
| `opening-reveal.json` | 影片开场展开的画面、时长和音效定位。 |
| `question-problem-script.json` | 学生求助情境的四段旁白。 |
| `question-problem.json` | 学生求助情境的字幕、画面步骤与时长。 |
| `questions-design.json` | 六张全屏技术问题卡的图文设计及转场设定。 |
| `scenes.json` | 早版 C01–C10 技术片的章节定义、时长与字幕。 |
| `social-impact-script.json` | 叙述校园互助与 SDG 4、10 的旁白文本。 |
| `social-impact.json` | 社会影响章节的镜头、字幕及音乐和效果定位。 |
| `technical-questions.json` | 六个全屏技术问题版的提问、画面、时间和配音安排。 |
| `timing.ts` | 定义场景数据与视频参数，并把场景位置、时长和出入点换算成视频帧。 |
| `voice-timing.json` | 早版 C01–C10 技术讲解的实测旁白时长。 |

### 视频制作脚本 · `video/scripts/`

| 文件 | 用途 |
| --- | --- |
| `audio.mjs` | 制作旁白和音效素材，并渲染或混合旁白、音乐、效果等音轨。 |
| `capture-chapters.py` | 在隔离环境录下错误、写入 TXT、重启与恢复等章的操作。 |
| `capture-live-demo.py` | 自动操作多账号浏览器，拍下实机演示及补充场景，并记录可验证的时间点。 |
| `chapter-clips.mjs` | 用录屏文件生成异常和存档章节的片段清单。 |
| `chapter-cues.mjs` | 测量或整理第 7–9 章旁白时间，写回章节的字幕与画面提示。 |
| `chapter-story-voice.mjs` | 生成新版异常、存档和结尾章节旁白与提示点。 |
| `check-human.mjs` | 验证替换的真人配音和讲者音轨能按选择接入。 |
| `check.mjs` | 校验时间轴、引用文件、章节边界及渲染所需输入。 |
| `evidence.mjs` | 从应用代码抽取当前真实片段，更新证据数据及视频素材。 |
| `evidence/TraceExceptions.java` | 触发并记录 Java 错误案例，供影片对照。 |
| `evidence/exceptions.py` | 运行测试、汇总错误案例与相应证据。 |
| `extended-error-voice.mjs` | 制作或更新 E02 延长版错误解说和台词提示。 |
| `introduction-voice.mjs` | 制作项目与队伍介绍旁白和字幕定位。 |
| `live-demo-edit.mjs` | 将实机原片、事件定位与旁白拼成可渲染的镜头清单，并导出相关剪辑报告。 |
| `live-demo-voice.mjs` | 从 D01–D04 旁白稿生成配音和实测语句时间。 |
| `media.mjs` | 共用媒体工具，定位 FFmpeg、FFprobe、素材、输出目录和媒体信息。 |
| `natural-voice.mjs` | 生成自然语速技术讲解版的配音和时间。 |
| `question-previews.mjs` | 分别输出各张技术问题卡的预览片段和截图。 |
| `question-problem-voice.mjs` | 制作学生求助情境的旁白及提示时间。 |
| `question-voice.mjs` | 制作全屏技术提问版旁白及时间。 |
| `render.mjs` | 选择影片剪辑、渲染并输出洁净画面、混音预览、独立音轨和字幕。 |
| `review-frames.mjs` | 输出代表画面与联系表，方便审查章节中的布局与时序。 |
| `review-live-demo.py` | 按关键帧和事件时间检查实机演示播放与内容。 |
| `social-impact-voice.mjs` | 生成社会影响旁白，并测量字幕和画面所需时间。 |
| `verify-live-demo.mjs` | 专门核验实机演示渲染输出、素材、时序与真机片段对应。 |
| `verify.mjs` | 核对技术片或其他章节的输出文件、时长、音视频属性及字幕安排。 |

### 视频图片与声音 · `video/public/`

| 文件 | 用途 |
| --- | --- |
| `assets/archived-match.png` | 早期 Retriever 的匹配结果截图，供技术影片对照。 |
| `assets/feature-composer.png` | 提问表单截图，展示自然语言请求。 |
| `assets/feature-home-mobile.png` | 手机首页截图，展示响应式版面。 |
| `assets/feature-home.png` | 桌面首页截图，供影片介绍及技术讲解。 |
| `assets/feature-profile.png` | 能力档案截图，展示分数和技能。 |
| `assets/feature-review.png` | 请求草稿审核截图，展示确认前可编辑资料。 |
| `assets/feature-wisdom.png` | Collective Wisdom 画面截图，供影片展示摘要与来源。 |
| `assets/mascot.jpg` | 影片使用的 UMate 吉祥物图像。 |
| `assets/sdg/01.jpg` | SDG 1「无贫穷」的图标，供社会影响章节使用。 |
| `assets/sdg/02.jpg` | SDG 2「零饥饿」的图标，供社会影响章节使用。 |
| `assets/sdg/03.jpg` | SDG 3「良好健康与福祉」的图标，供社会影响章节使用。 |
| `assets/sdg/04.jpg` | SDG 4「优质教育」的图标，供社会影响章节使用。 |
| `assets/sdg/05.jpg` | SDG 5「性别平等」的图标，供社会影响章节使用。 |
| `assets/sdg/06.jpg` | SDG 6「清洁饮水和卫生设施」的图标，供社会影响章节使用。 |
| `assets/sdg/07.jpg` | SDG 7「经济适用的清洁能源」的图标，供社会影响章节使用。 |
| `assets/sdg/08.jpg` | SDG 8「体面工作和经济增长」的图标，供社会影响章节使用。 |
| `assets/sdg/09.jpg` | SDG 9「产业、创新和基础设施」的图标，供社会影响章节使用。 |
| `assets/sdg/10.jpg` | SDG 10「减少不平等」的图标，供社会影响章节使用。 |
| `assets/sdg/11.jpg` | SDG 11「可持续城市和社区」的图标，供社会影响章节使用。 |
| `assets/sdg/12.jpg` | SDG 12「负责任消费和生产」的图标，供社会影响章节使用。 |
| `assets/sdg/13.jpg` | SDG 13「气候行动」的图标，供社会影响章节使用。 |
| `assets/sdg/14.jpg` | SDG 14「水下生物」的图标，供社会影响章节使用。 |
| `assets/sdg/15.jpg` | SDG 15「陆地生物」的图标，供社会影响章节使用。 |
| `assets/sdg/16.jpg` | SDG 16「和平、正义与强大机构」的图标，供社会影响章节使用。 |
| `assets/sdg/17.jpg` | SDG 17「促进目标实现的伙伴关系」的图标，供社会影响章节使用。 |
| `audio/music/study-loop.wav` | 可循环的背景音乐。 |
| `audio/sfx/count.wav` | 计数变化的音效。 |
| `audio/sfx/insert.wav` | 插入项目出现时的音效。 |
| `audio/sfx/save.wav` | 保存完成的音效。 |
| `audio/sfx/select.wav` | 选择项目的音效。 |
| `audio/sfx/send.wav` | 发送请求或动作转换时的音效。 |
| `audio/sfx/swap.wav` | 交换或切换时的音效。 |
| `recordings/README.md` | 说明录屏放置位置、用途和替换方式。 |
| `voiceover/human/README.md` | 说明如何放入真人语音、命名 WAV 与覆盖内置旁白。 |

### AI 旁白文件 · `video/public/voiceover/ai/`

| 文件 | 用途 |
| --- | --- |
| `C01.mp3` | 早期剪辑旁白，内容是「Java 后端」。 |
| `C02.mp3` | 早期剪辑旁白，内容是「封装」。 |
| `C03.mp3` | 早期剪辑旁白，内容是「继承」。 |
| `C04.mp3` | 早期剪辑旁白，内容是「运行时多态」。 |
| `C05.mp3` | 早期剪辑旁白，内容是「数组与计数器」。 |
| `C06.mp3` | 早期剪辑旁白，内容是「异常及文件读写」。 |
| `C07.mp3` | 早期剪辑旁白，内容是「匹配规则」。 |
| `C08.mp3` | 早期剪辑旁白，内容是「公平机制和 Fisher–Yates」。 |
| `C09.mp3` | 早期剪辑旁白，内容是「AI 的作用」。 |
| `C10.mp3` | 早期剪辑旁白，内容是「React 与 Java 的接口」。 |
| `E01.mp3` | 早期剪辑旁白，内容是「错误处理章节开头」。 |
| `E02-master.mp3` | 早期剪辑旁白，内容是「错误案例的延长版主混音旁白」。 |
| `E02.mp3` | 早期剪辑旁白，内容是「逐项讲解 Java 错误案例」。 |
| `E03.mp3` | 早期剪辑旁白，内容是「错误处理章节收束」。 |
| `F01.mp3` | 早期剪辑旁白，内容是「校园互助下一步」。 |
| `F02.mp3` | 早期剪辑旁白，内容是「UMate 品牌结尾」。 |
| `R01.mp3` | 早期剪辑旁白，内容是「写入真实的本机 TXT 档案」。 |
| `R02.mp3` | 早期剪辑旁白，内容是「重启后恢复同一请求和回复」。 |
| `R03.mp3` | 早期剪辑旁白，内容是「项目测试及验证结果」。 |
| `T01.mp3` | 早期剪辑旁白，内容是「UMate 如何运作」。 |
| `T02.mp3` | 早期剪辑旁白，内容是「怎样管理学生资料」。 |
| `T03.mp3` | 早期剪辑旁白，内容是「怎样支持不同求助需求」。 |
| `T04.mp3` | 早期剪辑旁白，内容是「怎样匹配合适的人」。 |
| `T05.mp3` | 早期剪辑旁白，内容是「AI 怎样辅助 UMate」。 |
| `T06.mp3` | 早期剪辑旁白，内容是「邀请、连接与可靠性」。 |
| `chapter-story/E01.wav` | 工程故事版旁白，内容是「错误处理章节开头」。 |
| `chapter-story/E02.wav` | 工程故事版旁白，内容是「逐项讲解 Java 错误案例」。 |
| `chapter-story/F01.wav` | 工程故事版旁白，内容是「校园互助下一步」。 |
| `chapter-story/F02.wav` | 工程故事版旁白，内容是「UMate 品牌结尾」。 |
| `chapter-story/R00.wav` | 工程故事版旁白，内容是「引出 Java 重启与资料恢复」。 |
| `chapter-story/R01.wav` | 工程故事版旁白，内容是「写入真实的本机 TXT 档案」。 |
| `chapter-story/R02.wav` | 工程故事版旁白，内容是「重启后恢复同一请求和回复」。 |
| `introduction/I01.wav` | 产品介绍章节旁白，内容是「介绍 UMate」。 |
| `introduction/I02.wav` | 产品介绍章节旁白，内容是「介绍团队」。 |
| `introduction/I03.wav` | 产品介绍章节旁白，内容是「介绍校园生活与学生服务赛道」。 |
| `live-demo/D01.wav` | 实机演示章节旁白，内容是「注册、能力档案和勿扰」。 |
| `live-demo/D02.wav` | 实机演示章节旁白，内容是「技术提问、分类与匹配」。 |
| `live-demo/D03.wav` | 实机演示章节旁白，内容是「邀请、回复、汇总及结案」。 |
| `live-demo/D04.wav` | 实机演示章节旁白，内容是「学业、组队、拼车及连接」。 |
| `natural/T01.wav` | 自然语速技术版旁白，内容是「UMate 如何运作」。 |
| `natural/T02.wav` | 自然语速技术版旁白，内容是「怎样管理学生资料」。 |
| `natural/T03.wav` | 自然语速技术版旁白，内容是「怎样支持不同求助需求」。 |
| `natural/T04.wav` | 自然语速技术版旁白，内容是「怎样匹配合适的人」。 |
| `natural/T05.wav` | 自然语速技术版旁白，内容是「AI 怎样辅助 UMate」。 |
| `natural/T06.wav` | 自然语速技术版旁白，内容是「邀请、连接与可靠性」。 |
| `question-problem/Q01.wav` | 问题情境章节旁白，内容是「假设你需要帮助」。 |
| `question-problem/Q02.wav` | 问题情境章节旁白，内容是「向哪里求助」。 |
| `question-problem/Q03.wav` | 问题情境章节旁白，内容是「求助渠道过于分散」。 |
| `question-problem/Q04.wav` | 问题情境章节旁白，内容是「引出 UMate 要回答的问题」。 |
| `questions/T01.wav` | 全屏提问技术版旁白，内容是「UMate 如何运作」。 |
| `questions/T02.wav` | 全屏提问技术版旁白，内容是「怎样管理学生资料」。 |
| `questions/T03.wav` | 全屏提问技术版旁白，内容是「怎样支持不同求助需求」。 |
| `questions/T04.wav` | 全屏提问技术版旁白，内容是「怎样匹配合适的人」。 |
| `questions/T05.wav` | 全屏提问技术版旁白，内容是「AI 怎样辅助 UMate」。 |
| `questions/T06.wav` | 全屏提问技术版旁白，内容是「邀请、连接与可靠性」。 |
| `social-impact/S01.wav` | 社会影响章节旁白，内容是「同一校园的社交资源差异」。 |
| `social-impact/S02.wav` | 社会影响章节旁白，内容是「连接校园」。 |
| `social-impact/S06.wav` | 社会影响章节旁白，内容是「SDG 4 优质教育」。 |
| `social-impact/S07.wav` | 社会影响章节旁白，内容是「SDG 10 减少不平等」。 |
| `social-impact/S08.wav` | 社会影响章节旁白，内容是「用校园互助创造更多机会」。 |

### 异常和重启录屏 · `video/public/recordings/chapters/`

| 文件 | 用途 |
| --- | --- |
| `after.mp4` | 重启并重新登录后，重新打开保存的请求。 |
| `after.png` | 重启恢复后的定格证据。 |
| `before.mp4` | 重启前展示已保存请求、回答和摘要。 |
| `before.png` | 重启前的定格画面，供前后对照。 |
| `duplicate.mp4` | 重复学号的注册错误。 |
| `exceptions.json` | 错误用例及测试证据清单。 |
| `invalid.mp4` | 无效输入时的界面反馈。 |
| `login-error.mp4` | 用错误密码登录时的反馈。 |
| `missing.mp4` | 查找不存在的记录时的反馈。 |
| `persistence.json` | 存档、服务重启和恢复的核验记录。 |
| `register.mp4` | 注册写入存档场景的浏览器录屏。 |
| `request.mp4` | 创建和提交请求的浏览器录屏。 |
| `respond.mp4` | 帮手将答复写入同一请求的录屏。 |
| `terminal-files.mp4` | 终端里查看生成的学生与请求 TXT。 |
| `terminal-restart.mp4` | 终端里停止和重新启动 Java。 |

### 实机演示原始录屏 · `video/public/recordings/live-demo/raw/`

| 文件 | 用途 |
| --- | --- |
| `D01-home.mp4` | 实机打开首页。 |
| `D01-registration.mp4` | 填写注册、注册成功并登录。 |
| `D01-ai-profile.mp4` | 填写经历，查看并确认 AI 草拟的能力资料。 |
| `D01-manual-assessment.mp4` | 打开手动自评并填等级与标签。 |
| `D01-availability.mp4` | 切换勿扰和可帮忙状态。 |
| `D02-question-and-classification.mp4` | 输入 CSV 问题并等待分类草稿。 |
| `D02-confirmation-and-matching.mp4` | 审核必要技能、确认请求并看到匹配结果。 |
| `D03-helper-01.mp4` | 第一位实际获邀的帮手接受并回答。 |
| `D03-helper-02.mp4` | 第二位实际获邀的帮手接受并回答。 |
| `D03-helper-03.mp4` | 第三位实际获邀的帮手接受并回答。 |
| `D03-originals-and-summary.mp4` | 发起人显示原始回复并生成 AI 摘要。 |
| `D03-resolution.mp4` | 把同一请求标记为已解决。 |
| `D04-academic.mp4` | 创建 Academic 的 FYP 指导请求。 |
| `D04-hackathon-request.mp4` | 发出线下 Hackathon Developer 招募。 |
| `D04-hackathon-interest.mp4` | 帮手表明组队意愿。 |
| `D04-hackathon-confirmation.mp4` | 发起人确认组队。 |
| `D04-ride-request.mp4` | 发出带时段和路线的拼车请求。 |
| `D04-ride-interest.mp4` | 帮手表明拼车意愿。 |
| `D04-ride-confirmation.mp4` | 发起人确认拼车。 |
| `D04-connections.mp4` | 在 Connections 展示已确认的组队和拼车关系。 |
| `D04-supplement-decline.mp4` | 补充场景中帮手婉拒邀请。 |
| `D04-supplement-no-candidates.mp4` | 补充场景中没有符合技能条件的人。 |
| `D04-supplement-replacement-request.mp4` | 补充场景中创建有第四位候选人的技术请求。 |
| `D04-supplement-replacement.mp4` | 补充场景中触发补配并展示新邀请。 |

### 实机演示成片镜头 · `video/public/recordings/live-demo/selected/`

| 文件 | 用途 |
| --- | --- |
| `D01-01-hold.jpg` | 「实机首页与提问入口」的定格，供剪辑衔接。 |
| `D01-01.mp4` | 剪入实机演示的片段，实机首页与提问入口。 |
| `D01-02.mp4` | 剪入实机演示的片段，填写注册表及进入账户。 |
| `D01-03.mp4` | 剪入实机演示的片段，输入个人学习经历。 |
| `D01-04.mp4` | 剪入实机演示的片段，AI 给出能力建议。 |
| `D01-05-hold.jpg` | 「展示确认档案按钮」的定格，供剪辑衔接。 |
| `D01-05.mp4` | 剪入实机演示的片段，展示确认档案按钮。 |
| `D01-06-hold.jpg` | 「手动填写三个等级与标签」的定格，供剪辑衔接。 |
| `D01-06.mp4` | 剪入实机演示的片段，手动填写三个等级与标签。 |
| `D01-07-hold.jpg` | 「展示勿扰开关」的定格，供剪辑衔接。 |
| `D01-07.mp4` | 剪入实机演示的片段，展示勿扰开关。 |
| `D02-01.mp4` | 剪入实机演示的片段，写下 CSV 求助题目。 |
| `D02-02.mp4` | 剪入实机演示的片段，提交自然语言问题给 Java。 |
| `D02-03.mp4` | 剪入实机演示的片段，显示 AI 识别出的 Technical 和 Java。 |
| `D02-04.mp4` | 剪入实机演示的片段，审核表单与 Java 必要技能。 |
| `D02-05-hold.jpg` | 「显示主匹配、后备与邀请结果」的定格，供剪辑衔接。 |
| `D02-05.mp4` | 剪入实机演示的片段，显示主匹配、后备与邀请结果。 |
| `D03-01.mp4` | 剪入实机演示的片段，收到真实的求助邀请。 |
| `D03-02-hold.jpg` | 「接受邀请后打开回答框」的定格，供剪辑衔接。 |
| `D03-02.mp4` | 剪入实机演示的片段，接受邀请后打开回答框。 |
| `D03-03-hold.jpg` | 「第二位帮手提交回复」的定格，供剪辑衔接。 |
| `D03-03.mp4` | 剪入实机演示的片段，第二位帮手提交回复。 |
| `D03-04-hold.jpg` | 「第三位帮手提交回复」的定格，供剪辑衔接。 |
| `D03-04.mp4` | 剪入实机演示的片段，第三位帮手提交回复。 |
| `D03-05.mp4` | 剪入实机演示的片段，展示三份原始回答与匿名出处。 |
| `D03-06.mp4` | 剪入实机演示的片段，触发生成 AI 摘要。 |
| `D03-07.mp4` | 剪入实机演示的片段，展示摘要对应 R1–R3。 |
| `D03-08.mp4` | 剪入实机演示的片段，点选已解决。 |
| `D03-09-hold.jpg` | 「显示已解决及保留的原始回复」的定格，供剪辑衔接。 |
| `D03-09.mp4` | 剪入实机演示的片段，显示已解决及保留的原始回复。 |
| `D04-01-hold.jpg` | 「展示 Academic 的主题和所需技能」的定格，供剪辑衔接。 |
| `D04-01.mp4` | 剪入实机演示的片段，展示 Academic 的主题和所需技能。 |
| `D04-02-hold.jpg` | 「填写组队日期、模式和角色」的定格，供剪辑衔接。 |
| `D04-02.mp4` | 剪入实机演示的片段，填写组队日期、模式和角色。 |
| `D04-03-hold.jpg` | 「帮手表示组队意愿」的定格，供剪辑衔接。 |
| `D04-03.mp4` | 剪入实机演示的片段，帮手表示组队意愿。 |
| `D04-04-hold.jpg` | 「发起人确认组队」的定格，供剪辑衔接。 |
| `D04-04.mp4` | 剪入实机演示的片段，发起人确认组队。 |
| `D04-05-hold.jpg` | 「填写拼车时间和路线」的定格，供剪辑衔接。 |
| `D04-05.mp4` | 剪入实机演示的片段，填写拼车时间和路线。 |
| `D04-06-hold.jpg` | 「帮手表示拼车意愿」的定格，供剪辑衔接。 |
| `D04-06.mp4` | 剪入实机演示的片段，帮手表示拼车意愿。 |
| `D04-07.mp4` | 剪入实机演示的片段，发起人确认拼车。 |
| `D04-08.mp4` | 剪入实机演示的片段，展示两种已确认的关系。 |

### 本机运行文件和生成产物

| 路径或文件名 | 用途 |
| --- | --- |
| `backend/.env` | 本机 AI 配置，由 Java 启动终端加载。 |
| `backend/data/students.txt` | 本机默认运行时学生档案。 |
| `backend/data/students.txt.lock` | 学生档案的写入锁。若指定其他 TXT 路径，锁会生成在相应档案旁边。 |
| 运行时的 `requests.txt` 和 `requests.txt.lock` | 存储请求资料并协调写入。现场使用启动时指定的临时路径。 |
| `backend/build/classes/`、`backend/build/tests/` | Java 编译出来的应用和测试 `.class` 文件。 |
| `frontend/dist/` | Vite 打包的两个网页入口、JS、CSS 与图片。文件名中的哈希会随代码变化。 |
| `frontend/tests/__pycache__/` | Python 为加快测试脚本的载入而产生的字节码缓存。 |
| `frontend/node_modules/`、`video/node_modules/` | npm 安装的第三方工具、前端库或视频库。版本由对应目录的锁文件说明。 |
| `video/out/live-demo/` | 现场演示章节的成片、字幕、同步记录、审查图和录制补拍资料。 |
| `video/out/archive/` | 早期影片版本和当时的音轨、时间及审查资料。 |
| `video/out/*-review/`、`video/out/*-stills/` | 供校对不同章节的截图、联系表和预览。 |
| `video/out/question-transitions/` | 六个技术提问卡的转场预览及截图。 |
| `video/out/*-clean.mp4`、`*-instrumental.mp4`、`*-preview-ai.mp4` | 分别是洁净画面、带音乐音效的混音版、带临时 AI 旁白的预览版。 |
| `video/out/*-captions.srt`、`*-music.wav`、`*-narration.wav`、`*-sfx.wav` | 字幕和三类独立音轨，可供后期替换。 |
| `video/out/*-verification.json`、`*-cues.json` 等 | 渲染检查结果、时间提示点及制作所需的机器可读记录。 |

### 本次验证

已从空白示范档案生成 12 位学生，重新载入存档并逐一验证密码。用本稿的英文问题和三条回复在浏览器走完手动 CSV 演示，确认了三位帮手的匹配层级，以及重启后原始答复和结案状态会恢复。

UMate 的端到端测试也通过了注册、四标签页、AI 档案建议、AI 分类、摘要、双方确认和补配。AI 测试使用本地 HTTPS 模拟服务，现场 OpenRouter 依照上面的启动配置另行试跑。
