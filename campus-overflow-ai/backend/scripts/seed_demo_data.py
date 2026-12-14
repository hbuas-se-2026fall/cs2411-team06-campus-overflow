#!/usr/bin/env python3
"""演示数据播种：教师 3、学生 43（含 3 名助教）、课程 8、课程问题 50。

设计要点：
- 幂等：账号按用户名、课程按编码、问题按（课程 + 标题）去重，可反复执行。
- 注册接口只产出学生，因此教师账号注册后用一次 SQL 改角色；助教保持 role=student，
  通过「学生申请 + 课程教师审核」的正式链路授予，保证课程能力与审计数据真实。
- 写入一律走 HTTP 接口（业务规则、清洗、通知都跑真实逻辑），只有角色修正与幂等检查读库。

用法（在 backend 目录、backend.env 已加载的环境下）：
    .venv/bin/python scripts/seed_demo_data.py --base-url http://127.0.0.1:8000
    .venv/bin/python scripts/seed_demo_data.py --dry-run   # 只打印计划，不写数据
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import bindparam, create_engine, text
from sqlalchemy.engine import Engine

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import settings  # noqa: E402  必须放在 sys.path 调整之后

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

# 内容与流程分离：题库补充、配对回答、评论与标签词表都在 seed_content 里维护
from seed_content import (  # noqa: E402
    ANSWER_BANK,
    COMMENT_POOL,
    MATERIAL_LIBRARY,
    QUESTION_BANK_EXTRA,
    TAG_POOL,
)

DEMO_EMAIL_DOMAIN = "co-demo.cn"
DEMO_SEMESTER = "2026秋"
SECRET_PASSWORD_FILE = Path("/root/co-keep/secrets/demo_password")

TEACHERS: tuple[str, ...] = ("teacher1", "teacher2", "teacher3")
STUDENTS: tuple[str, ...] = tuple(f"student{i}" for i in range(1, 44))


@dataclass(frozen=True)
class CourseSpec:
    """一门演示课程的静态定义。"""

    name: str
    code: str
    teacher: str
    description: str


COURSES: tuple[CourseSpec, ...] = (
    CourseSpec("数据结构", "CS101", "teacher1", "线性表、树、图与排序查找，配套教材知识库可检索"),
    CourseSpec("操作系统", "CS102", "teacher1", "进程线程、内存管理、文件系统与同步机制"),
    CourseSpec("计算机组成原理", "CS103", "teacher1", "数据表示、运算器、存储层次与流水线"),
    CourseSpec("计算机网络", "CS104", "teacher2", "分层协议、TCP/IP、拥塞控制与网络安全"),
    CourseSpec("软件工程", "SE201", "teacher2", "需求分析、设计模式、测试与项目过程管理"),
    CourseSpec("模拟电路", "EE201", "teacher3", "放大电路、频率响应与反馈稳定性分析"),
    CourseSpec("嵌入式系统原理", "EE202", "teacher3", "MCU 架构、外设驱动、实时调度与低功耗"),
    CourseSpec("网络工程", "NE201", "teacher2", "综合布线、路由交换配置与网络运维排障"),
)

# 助教：3 名学生分别担任一门主干课的助教（助教本身仍是学生账号）
ASSISTANTS: tuple[tuple[str, str], ...] = (
    ("student2", "CS101"),
    ("student3", "CS102"),
    ("student4", "CS104"),
)

QUESTION_BANK: dict[str, tuple[tuple[str, str], ...]] = {
    "CS101": (
        (
            "顺序表和链表在实际项目里该怎么选？",
            "顺序表支持 O(1) 随机访问，但中间插入删除要搬移元素；链表插入删除 O(1)，"
            "但访问要遍历、每个节点还有指针开销且缓存不友好。\n\n"
            "我的理解是：读多写少、需要按下标访问时选顺序表，频繁在头部或中间插入删除才用链表。"
            "想确认还有没有别的判断维度，比如内存碎片和缓存命中率。",
        ),
        (
            "为什么快速排序在近乎有序的数据上会退化？",
            "经典快排固定取首元素做基准，有序输入每次划分只减少一个元素，递归深度退化成 O(n)，"
            "整体复杂度变成 O(n²)。\n\n"
            "三数取中或随机基准能缓解，三路划分还能处理大量重复元素。"
            "想确认工程里是不是直接用内省排序（introsort）兜底。",
        ),
        (
            "哈希表冲突处理：链地址法和开放寻址法怎么选？",
            "开放寻址法缓存友好、不需要额外指针，但删除要用墓碑标记，装载因子高时探测链变长；"
            "链地址法删除简单，但节点分散在堆上。\n\n"
            "Java 的 HashMap 用链表加红黑树，Python 的 dict 用开放寻址。"
            "想确认删除频繁的场景是不是应该偏向链地址法。",
        ),
        (
            "二叉搜索树、AVL 树、红黑树该怎么取舍？",
            "AVL 严格平衡，查询更快但插入删除旋转多；红黑树近似平衡，插删代价低，"
            "适合写多的场景（如 std::map）。\n\n"
            "如果数据基本静态，直接用有序数组加二分可能更好。想确认实际工程里红黑树是不是默认选择。",
        ),
        (
            "B+ 树为什么比 B 树更适合做数据库索引？",
            "B+ 树只有叶子节点存数据，非叶节点只存键，同样一个磁盘页能放更多键，树高更低、"
            "磁盘 IO 更少；叶子节点还用链表串起来，范围查询顺着叶子扫即可。\n\n"
            "B 树做范围查询要中序遍历回跳。想确认 InnoDB 聚簇索引的叶子节点存的是整行还是主键。",
        ),
        (
            "堆排序建堆为什么是 O(n) 而不是 O(n log n)？",
            "自底向上从最后一个非叶节点开始下沉，大部分节点在底层、可下沉高度很小，"
            "求和后总代价是 O(n)；而逐个插入建堆才是 O(n log n)。\n\n"
            "但堆排序整体仍是 O(n log n)，因为每次取堆顶后都要重新调整。想确认这个推导是否严谨。",
        ),
        (
            "邻接矩阵和邻接表分别适合什么稠密度的图？",
            "邻接矩阵固定 O(V²) 空间，判断两点是否相邻是 O(1)，适合稠密图；"
            "邻接表 O(V+E)，遍历邻居高效，适合稀疏图。\n\n"
            "像路网这种稀疏图基本都用邻接表。想确认带权图用邻接表时是不是常写 "
            "vector<vector<pair<int,int>>>。",
        ),
        (
            "Dijkstra 为什么不能处理负权边？",
            "Dijkstra 的正确性依赖「已确定的最短距离不会再被更新」这个贪心前提；"
            "负权边会让后加入的点反过来缩短已确定点的距离，前提失效。\n\n"
            "有负权要用 Bellman-Ford 或 SPFA，存在负环则最短路无定义。想确认 SPFA 在稠密图上的最坏情况。",
        ),
        (
            "KMP 的 next 数组到底在优化什么？",
            "next 记录模式串自身的最长相等前后缀，失配时利用已经匹配过的信息直接右移模式串，"
            "主串指针不用回退，把暴力 O(nm) 降到 O(n+m)。\n\n"
            "想确认 next 数组和前缀函数 pi 是不是同一个东西，只是下标定义差一位。",
        ),
        (
            "递归一定可以用栈改写成非递归吗？",
            "理论上任何递归都能用显式栈模拟调用栈，因为递归本质就是栈；"
            "尾递归可以直接改成循环，编译器还能做尾调用优化。\n\n"
            "但像二叉树后序遍历这种，显式栈写起来更绕。想确认 C++ 里尾递归优化是否有语言级保证。",
        ),
        (
            "并查集的路径压缩和按秩合并能同时用吗？",
            "可以，两者结合后单次操作的均摊复杂度是 O(α(n))，几乎等同于常数。"
            "按秩合并保证树高不失控，路径压缩把访问过的节点直接挂到根上。\n\n"
            "想确认只做路径压缩、不做按秩合并时复杂度是多少。",
        ),
        (
            "Trie 适合前缀检索，为什么不适合全文检索？",
            "Trie 按字符逐层展开，公共前缀共享节点，前缀匹配和自动补全很快；"
            "但全文检索需要按词项做倒排，Trie 无法高效支持任意子串匹配和多词组合查询，空间也不划算。\n\n"
            "想确认中文场景是不是要先分词再建 Trie。",
        ),
        (
            "跳表相比平衡树有什么工程优势？",
            "跳表实现简单、不需要旋转，插入删除只改指针；并发场景可以用原子操作做无锁版本"
            "（Redis 的 zset 就是跳表）。代价是空间开销更大。\n\n"
            "想确认跳表的期望复杂度确实是 O(log n)，以及层数上限怎么定。",
        ),
        (
            "拓扑排序检测到环时程序应该怎么处理？",
            "Kahn 算法最后如果输出的顶点数小于总数，说明剩下的顶点入度都不为 0，也就是存在环。\n\n"
            "这时应该明确报错并给出环上的节点，而不是静默返回部分序列。想确认怎么把具体的那条环定位出来。",
        ),
        (
            "删除链表倒数第 k 个节点，双指针为什么可行？",
            "快指针先走 k 步，然后快慢指针同步前进，快指针到尾时慢指针正好落在倒数第 k 个位置，"
            "因为两者始终保持 k 步的间隔。\n\n"
            "加一个哑节点可以统一删除头节点的边界情况。想确认 k 大于链表长度时应该返回什么。",
        ),
    ),
    "CS102": (
        (
            "进程和线程的区别是什么，什么时候该用多进程？",
            "进程有独立地址空间，隔离性好，一个崩溃不影响其他；线程共享地址空间，创建切换和通信开销小。\n\n"
            "CPU 密集型任务、需要故障隔离，或者受 GIL 限制的 Python 场景，应该用多进程。"
            "想确认多进程通信的代价主要在序列化还是上下文切换。",
        ),
        (
            "多级页表和 TLB 是怎么配合的？",
            "64 位下单级页表大到无法接受，多级页表可以按需分配各级页表；"
            "但一次地址翻译要多次访存，TLB 缓存最近的页表项把常见情况压缩到一次访问。\n\n"
            "想确认大页（huge page）为什么能显著降低 TLB miss。",
        ),
        (
            "缺页中断的处理流程是怎样的？",
            "CPU 访问的页不在内存 → 触发缺页异常 → 陷入内核 → 检查地址是否合法 → "
            "从磁盘或交换区读入页面 → 更新页表 → 重新执行被中断的指令；非法访问则发 SIGSEGV。\n\n"
            "想确认页面置换和脏页写回发生在这个流程的哪一步。",
        ),
        (
            "死锁的四个必要条件，工程上怎么破坏？",
            "互斥、占有并等待、不可剥夺、循环等待。工程上最容易破坏的是循环等待（统一加锁顺序）"
            "和占有并等待（一次性申请全部资源），超时重试可以打破不可剥夺。\n\n"
            "想确认数据库里死锁检测和锁超时哪种更常用。",
        ),
        (
            "自旋锁和互斥锁的选择依据是什么？",
            "自旋锁忙等不睡眠，适合临界区极短、确定不会被抢占的场景（内核、多核）；"
            "互斥锁会让出 CPU，适合临界区长或可能阻塞的场景。单核上自旋基本没有意义。\n\n"
            "想确认用户态自旋锁在什么情况下反而更慢。",
        ),
        (
            "LRU 页面置换为什么在循环访问下表现很差？",
            "顺序循环访问一个略大于内存的工作集时，每次要访问的页恰好是刚被淘汰的那个，命中率接近 0。\n\n"
            "实际系统会用 LRU-K、CLOCK 或引入随机性来缓解。想确认 CLOCK 和严格 LRU 的命中率差距有多大。",
        ),
        (
            "fork 之后写时复制是怎么工作的？",
            "fork 时父子共享同一批物理页，页表都标记只读；任一方写入会触发保护异常，"
            "内核复制该页再恢复可写。这样避免了立即复制整个地址空间，exec 场景几乎零成本。\n\n"
            "想确认 COW 页的引用计数减到 1 时才真正独占，这个判断是怎么做的。",
        ),
        (
            "用户态和内核态切换的开销主要在哪里？",
            "主要来自保存恢复寄存器现场、切换内核栈、TLB 与缓存污染、权限与安全检查，"
            "以及流水线冲刷，单次大约几百纳秒到几微秒。\n\n"
            "逐字节读写这种频繁系统调用会把开销放大。想确认 mmap 是不是能有效减少这类切换。",
        ),
        (
            "生产者消费者用条件变量为什么要配 while 而不是 if？",
            "被唤醒不代表条件真的成立：可能存在虚假唤醒，也可能在重新拿到锁之前条件又被别的线程改变；"
            "while 会重新检查条件，if 会直接往下执行导致越界或空取。\n\n"
            "想确认 C++ 的 condition_variable 是否也允许虚假唤醒。",
        ),
        (
            "磁盘 IO 调度算法 SCAN 和 SSTF 的差别？",
            "SSTF 每次选距离最近的请求，吞吐高但远处请求可能饿死；SCAN 像电梯一样单向扫到底再折返，"
            "保证公平但平均寻道不一定最优。\n\n"
            "SSD 上这些机械寻道调度基本不重要了。想确认 CFQ 被移除后 Linux 默认用哪种调度器。",
        ),
        (
            "线程池的队列该用有界还是无界？",
            "无界队列会让任务无限堆积，最终 OOM 且延迟不可控；有界队列配合拒绝策略"
            "（阻塞、丢弃、调用者执行）能形成背压。生产环境一般用有界队列。\n\n"
            "想确认线程池大小对 CPU 密集和 IO 密集任务分别该怎么估。",
        ),
        (
            "inode 用完了但磁盘还有空间，怎么排查？",
            "用 df -i 看 inode 使用率。大量小文件（缓存、日志分片、会话文件）会耗尽 inode，"
            "此时 df -h 显示还有空间，但创建新文件会报 No space left on device。\n\n"
            "想确认 ext4 的 inode 数量是不是创建文件系统时就固定了。",
        ),
        (
            "为什么上下文切换频繁会拖垮吞吐量？",
            "每次切换都要保存恢复现场、切换地址空间导致 TLB 失效、破坏缓存局部性，纯开销不产出工作；"
            "切换频率高通常说明锁竞争严重或线程数远超核数。\n\n"
            "想确认 vmstat 里的 cs 指标多少算异常。",
        ),
    ),
    "CS103": (
        (
            "Cache 的三种映射方式各自的冲突特征是什么？",
            "直接映射实现简单，但同一索引的块会互相替换，冲突缺失多；全相联最灵活但比较器多、成本高；"
            "组相联折中，组内全相联、组间直接映射。\n\n"
            "想确认为什么 L1 常用 8 路组相联而不是更高。",
        ),
        (
            "写回和写直达在一致性上有什么区别？",
            "写直达每次写都同步到内存，实现简单、一致性容易保证，但写流量大；"
            "写回只写 cache，块被替换时才写回内存，减少访存但需要脏位，多核下还要处理缓存一致性。\n\n"
            "想确认写回配合写分配是不是常见组合。",
        ),
        (
            "为什么 CPI 不能单独用来衡量 CPU 性能？",
            "执行时间 = 指令数 × CPI × 时钟周期。CPI 只反映平均每条指令占用的周期数，"
            "如果指令集更复杂导致指令数少但 CPI 高，单看 CPI 会误判。\n\n"
            "想确认 SPEC 基准测试是怎么把这些指标综合起来的。",
        ),
        (
            "指令流水线的数据冒险有哪几种解决办法？",
            "转发（旁路）把结果直接送进执行级，减少停顿；停顿插入气泡兜底；"
            "编译器调度插入无关指令；寄存器重命名解决名称相关。RAW 靠转发，load-use 冒险仍需停一拍。\n\n"
            "想确认结构化冒险在现代 CPU 里还存在吗。",
        ),
        (
            "分支预测失败为什么要清空流水线？",
            "预测失败时已经按错误路径取指和译码，这些指令必须作废，流水线要回到分支点重新取指，"
            "损失约等于流水线深度乘以时钟周期。\n\n"
            "所以现代 CPU 用两级自适应预测器提高准确率。想确认推测执行和预测失败回滚的关系。",
        ),
        (
            "定点数和浮点数的表示范围差异从何而来？",
            "定点数小数点位置固定，范围由位宽决定、精度均匀；浮点数用阶码加尾数表示，"
            "范围由阶码位宽决定，精度随数值大小变化（有效位数固定）。\n\n"
            "同样 32 位，浮点范围大得多但大数附近精度差。想确认 IEEE 754 单精度有效位是 24 位二进制吗。",
        ),
        (
            "补码为什么能把减法变成加法？",
            "模 2^n 运算下，减去 a 等价于加上 a 的补数（2^n - a）。补码把符号位纳入同一个加法器，"
            "硬件只需要一套加法电路，符号位自然参与运算且结果正确。\n\n"
            "想确认溢出判断为什么可以看符号位进位是否一致。",
        ),
        (
            "总线带宽怎么算，和内存频率是什么关系？",
            "带宽 = 总线宽度（字节）× 频率 × 每周期传输次数（DDR 是 2）。"
            "例如 64 位、1600 MHz 的 DDR 理论带宽是 64/8 × 1600 × 2 = 25.6 GB/s。\n\n"
            "想确认实际带宽和理论值的差距主要来自哪里。",
        ),
        (
            "中断和 DMA 在数据传输上是怎么分工的？",
            "中断适合少量、偶发的数据，CPU 参与每次传输；DMA 由控制器直接搬运整块数据，"
            "只在结束时中断一次，适合磁盘、网卡这类大批量传输，能显著降低 CPU 占用。\n\n"
            "想确认 DMA 和 cache 的一致性怎么保证。",
        ),
        (
            "为什么多核 CPU 需要缓存一致性协议？",
            "每个核有私有 cache，同一地址可能在多个核里各有一份副本；一个核写入后其他核读到旧值就错了。"
            "MESI 用状态机配合总线监听或目录维护一致性。\n\n"
            "想确认伪共享为什么会严重拖慢性能，以及怎么避免。",
        ),
        (
            "存储器层次结构里的局部性原理具体指什么？",
            "时间局部性：刚访问过的数据很可能马上再被访问（循环变量、热点函数）；"
            "空间局部性：相邻地址很可能接着被访问（数组、顺序执行的指令）。\n\n"
            "Cache 和预取都建立在空间局部性上。想确认链表遍历比数组慢很多是不是主要因为这个。",
        ),
    ),
    "CS104": (
        (
            "TCP 三次握手为什么不能是两次？",
            "两次握手无法让服务端确认客户端收到了自己的 SYN-ACK，也无法阻止历史重复的连接请求"
            "建立无效连接；三次能让双方都确认对方的收发能力和初始序列号。\n\n"
            "想确认 SYN 洪泛攻击和半连接队列之间的关系。",
        ),
        (
            "四次挥手为什么需要 TIME_WAIT 状态？",
            "主动关闭方要保证最后的 ACK 能够到达（丢失时可重传），并让本次连接的残余报文在网络中消散，"
            "避免影响使用相同四元组的新连接。TIME_WAIT 时长是 2MSL。\n\n"
            "想确认服务端出现大量 TIME_WAIT 时该怎么优化。",
        ),
        (
            "TCP 拥塞控制的慢启动和快恢复有什么区别？",
            "慢启动每 RTT 拥塞窗口翻倍、指数增长，到阈值后进入拥塞避免线性增长；"
            "超时重传把窗口降到 1 重新慢启动，收到三个重复 ACK 则快重传加快恢复，窗口减半后线性增长。\n\n"
            "想确认除了 CUBIC 还有哪些算法在线上使用。",
        ),
        (
            "为什么 TCP 会出现粘包，应用层怎么解？",
            "TCP 是字节流，本身没有消息边界：多次 write 可能被合并成一个段，一次 write 也可能被拆成多段。\n\n"
            "解决办法要靠应用层协议：长度前缀、分隔符或定长消息。想确认 HTTP 的 Content-Length 和 "
            "chunked 编码就是干这个的吗。",
        ),
        (
            "HTTP/1.1 的队头阻塞和 HTTP/2 多路复用是什么关系？",
            "HTTP/1.1 同一条连接上请求必须串行，前一个响应慢会阻塞后面的，浏览器只能靠开多条连接缓解；"
            "HTTP/2 用二进制分帧在同一连接上多路复用、按流标识交错传输。\n\n"
            "但 TCP 层丢包仍会阻塞所有流。想确认 HTTP/3 换 QUIC 是不是就是为了解决这个问题。",
        ),
        (
            "HTTPS 握手里对称和非对称加密各起什么作用？",
            "非对称加密（RSA 或 ECDHE）用来协商会话密钥并验证证书，解决密钥分发问题；"
            "握手完成后的大量数据用对称加密（如 AES-GCM）传输，因为对称加密快几个数量级。\n\n"
            "想确认 ECDHE 的前向安全性是怎么保证的。",
        ),
        (
            "NAT 环境下 P2P 打洞的原理是什么？",
            "双方先通过信令服务器获知对方在公网上的映射地址，然后同时向对方发送 UDP 包，"
            "在各自 NAT 上建立出向映射，之后对方的数据包就能通过该映射进入。\n\n"
            "对称型 NAT 的端口映射与目标相关，打洞容易失败，需要中继。想确认 STUN 和 TURN 的分工。",
        ),
        (
            "MTU 和 MSS 是什么关系，分片会带来什么问题？",
            "MTU 是链路层能承载的最大帧负载（以太网 1500 字节），MSS = MTU - IP 头 - TCP 头 = 1460。"
            "超过 MTU 会在 IP 层分片。\n\n"
            "任一分片丢失整个报文都要重传，而且部分网络会丢弃分片，所以应该按 MSS 在 TCP 层分段。"
            "想确认路径 MTU 发现是怎么工作的。",
        ),
        (
            "为什么 ping 通但端口连不上？",
            "ping 走 ICMP，只说明网络层可达。端口连不上可能是目标服务没监听、被防火墙 DROP 或 REJECT、"
            "监听在 127.0.0.1 而不是 0.0.0.0，或者云上安全组没放行。\n\n"
            "排查要用 nc/telnet 测端口、ss -lntp 看监听、iptables 看规则。"
            "想确认 REJECT 和 DROP 在客户端表现上的差别。",
        ),
        (
            "DNS 递归查询和迭代查询有什么区别？",
            "递归查询是客户端问本地 DNS，本地 DNS 负责问到最终答案再返回；"
            "迭代查询是本地 DNS 逐级询问根、顶级域和权威服务器，每次拿到下一跳地址。\n\n"
            "客户端到本地 DNS 一般是递归，本地 DNS 对外一般用迭代。想确认 TTL 对切换 IP 的影响有多大。",
        ),
        (
            "滑动窗口和流量控制是什么关系？",
            "滑动窗口既是流量控制机制（接收方通过窗口字段告知还能接收多少，防止压垮接收端），"
            "也决定管道利用率（带宽时延积决定需要多大窗口）；拥塞控制则根据网络状况调整发送速率。\n\n"
            "想确认零窗口探测是怎么触发的。",
        ),
    ),
}

# 补 4 门课的题库（SE201/EE201/EE202/NE201），原题库只覆盖 CS101~CS104
QUESTION_BANK.update(QUESTION_BANK_EXTRA)

# 教材文件目录：markdown 原稿随脚本一起走，服务器上无需另传
MATERIAL_DIR = SCRIPT_DIR / "seed" / "materials"


class ApiError(RuntimeError):
    """接口返回非期望状态码。"""

    def __init__(self, status: int, payload: dict) -> None:
        super().__init__(f"HTTP {status}: {payload.get('message') or payload}")
        self.status = status
        self.payload = payload


# 直连目标站点：脚本跑在本机时系统代理常把请求带偏（并给出误导性的上游错误），
# 这里固定不走代理；需要代理时用环境变量把目标主机加入 NO_PROXY。
_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))
MAX_ATTEMPTS = 4
# 后端过载时会短时返回这些状态码（槽位忙、执行池排队、网关抖动），退避后重试即可
RETRYABLE_STATUS = frozenset({502, 503, 504})
# BFF 的登录态 Cookie 名按端口区分（co_token_3000 等），这里只按前缀识别
TOKEN_COOKIE_HINT = "co_token"
COOKIE_PREFIX = "ck:"


class Api:
    """极简 JSON 客户端；只依赖标准库，便于在服务器上直接运行。"""

    def __init__(self, base_url: str, api_prefix: str = "", pace_ms: int = 150) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_prefix = api_prefix.rstrip("/")
        self.pace = max(0, pace_ms) / 1000
        self._tokens: dict[str, str] = {}
        self._last_cookies: list[str] = []

    def call(
        self,
        method: str,
        path: str,
        *,
        body: dict | None = None,
        token: str | None = None,
        allow: tuple[int, ...] = (200,),
    ) -> dict:
        """带退避重试的调用：链路掐连接与 502/503/504 都重试，不中断整个播种。

        提问会触发后台 AI 回答，连着灌几十条时后端可能短时返回「服务繁忙」，
        这类过载是瞬时的，退避后重试即可，不该让整批数据半途而废。
        """
        last: Exception | None = None
        for attempt in range(1, MAX_ATTEMPTS + 1):
            try:
                return self._call_once(method, path, body=body, token=token, allow=allow)
            except (urllib.error.URLError, ConnectionResetError, TimeoutError) as error:
                last = error
                if attempt == MAX_ATTEMPTS:
                    break
                time.sleep(0.5 * attempt)
            except ApiError as error:
                last = error
                if error.status not in RETRYABLE_STATUS or attempt == MAX_ATTEMPTS:
                    raise
                time.sleep(3.0 * attempt)
        raise RuntimeError(
            f"请求失败（已重试 {MAX_ATTEMPTS} 次）：{method} "
            f"{self.base_url}{self.api_prefix}{path}：{last}"
        )

    def _call_once(
        self,
        method: str,
        path: str,
        *,
        body: dict | None,
        token: str | None,
        allow: tuple[int, ...],
    ) -> dict:
        data = None if body is None else json.dumps(body).encode("utf-8")
        if self.pace:
            # 连续不带间隔地灌上百个请求会被链路直接掐掉（表现为 DNS/连接重置）
            time.sleep(self.pace)
        url = f"{self.base_url}{self.api_prefix}{path}"
        request = urllib.request.Request(url, data=data, method=method)
        if data is not None:
            request.add_header("content-type", "application/json")
        if token:
            # 「ck:」前缀表示走前端 BFF 时拿到的 HttpOnly Cookie（BFF 不回传 access_token）
            if token.startswith(COOKIE_PREFIX):
                request.add_header("cookie", token[len(COOKIE_PREFIX):])
            else:
                request.add_header("authorization", f"Bearer {token}")
        try:
            with _OPENER.open(request, timeout=30) as response:
                status = response.status
                self._last_cookies = response.headers.get_all("Set-Cookie") or []
                raw = response.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as error:
            status = error.code
            self._last_cookies = error.headers.get_all("Set-Cookie") or [] if error.headers else []
            raw = error.read().decode("utf-8", "replace")
        payload: dict = {}
        if raw.strip():
            try:
                payload = json.loads(raw)
            except json.JSONDecodeError:
                payload = {"message": raw[:200]}
        if status not in allow:
            raise ApiError(status, payload)
        return payload

    def register(self, username: str, password: str) -> None:
        self.call(
            "POST",
            "/api/auth/register",
            body={
                "username": username,
                "email": f"{username}@{DEMO_EMAIL_DOMAIN}",
                "password": password,
            },
            allow=(200, 400, 409),
        )

    def login(self, account: str, password: str) -> str:
        cached = self._tokens.get(account)
        if cached:
            return cached
        payload = self.call(
            "POST", "/api/auth/login", body={"account": account, "password": password}
        )
        token = str((payload.get("data") or {}).get("access_token") or "")
        if not token:
            # 走 BFF 时 token 只在 Set-Cookie 里（HttpOnly），后续请求用 Cookie 认证
            cookie = self._token_cookie()
            if cookie:
                token = f"{COOKIE_PREFIX}{cookie}"
        if not token:
            raise RuntimeError(f"登录未返回凭据：{account}（{payload.get('message')}）")
        self._tokens[account] = token
        return token

    def _token_cookie(self) -> str | None:
        for raw in self._last_cookies:
            pair = raw.split(";", 1)[0].strip()
            name = pair.split("=", 1)[0]
            if name.startswith(TOKEN_COOKIE_HINT) and "=" in pair:
                return pair
        return None

    def upload(
        self,
        path: str,
        *,
        file_path: Path,
        token: str | None = None,
        fields: dict[str, str] | None = None,
        allow: tuple[int, ...] = (200,),
    ) -> dict:
        """multipart 上传（教材导入用）：手写表单体，保持零三方依赖。"""
        boundary = f"----co-seed-{int(time.time() * 1000)}"
        body = bytearray()
        for name, value in (fields or {}).items():
            body += f"--{boundary}\r\n".encode()
            body += f'content-disposition: form-data; name="{name}"\r\n\r\n'.encode()
            body += f"{value}\r\n".encode("utf-8")
        body += f"--{boundary}\r\n".encode()
        body += (
            f'content-disposition: form-data; name="file"; filename="{file_path.name}"\r\n'
            "content-type: text/markdown\r\n\r\n"
        ).encode()
        body += file_path.read_bytes()
        body += f"\r\n--{boundary}--\r\n".encode()
        headers = {"content-type": f"multipart/form-data; boundary={boundary}"}
        if token:
            if token.startswith(COOKIE_PREFIX):
                headers["cookie"] = token[len(COOKIE_PREFIX):]
            else:
                headers["authorization"] = f"Bearer {token}"
        if self.pace:
            time.sleep(self.pace)
        url = f"{self.base_url}{self.api_prefix}{path}"
        request = urllib.request.Request(
            url, data=bytes(body), method="POST", headers=headers
        )
        try:
            with _OPENER.open(request, timeout=180) as response:
                status = response.status
                raw = response.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as error:
            status = error.code
            raw = error.read().decode("utf-8", "replace")
        payload = json.loads(raw) if raw.strip() else {}
        if status not in allow:
            raise ApiError(status, payload)
        return payload


def username_set(engine: Engine | None) -> set[str] | None:
    """能连库时返回已存在用户名；只在 HTTP 上操作时返回 None（改为逐次尝试注册）。"""
    if engine is None:
        return None
    with engine.connect() as conn:
        return {row[0] for row in conn.execute(text("select username from users"))}


PROMOTE_SQL = (
    "update users set role = 'teacher' where username in ('" + "','".join(TEACHERS) + "');"
)


def promote_teachers(engine: Engine | None, dry_run: bool) -> None:
    """注册接口固定产出学生，教师角色在这里一次性修正。"""
    if engine is None:
        print("未连接数据库，跳过角色修正。若教师账号是本次新建的，请在库上执行：")
        print(f"  {PROMOTE_SQL}")
        return
    if dry_run:
        print(f"[dry-run] 将把 {len(TEACHERS)} 个账号角色改为 teacher：{', '.join(TEACHERS)}")
        return
    with engine.begin() as conn:
        conn.execute(
            text("update users set role = 'teacher' where username in :names").bindparams(
                bindparam("names", expanding=True)
            ),
            {"names": list(TEACHERS)},
        )
        conn.execute(
            text("update users set role = 'student' where username in :names").bindparams(
                bindparam("names", expanding=True)
            ),
            {"names": list(STUDENTS)},
        )


def course_ids(engine: Engine) -> dict[str, int]:
    with engine.connect() as conn:
        return {row[1]: int(row[0]) for row in conn.execute(text("select id, code from courses"))}


def all_course_ids(api: Api, password: str) -> dict[str, int]:
    """无库时的现状读取：课程列表接口返回全站课程（含编码），任一登录用户可读。"""
    token = api.login(STUDENTS[0], password)
    payload = api.call("GET", "/api/courses?page_size=100", token=token)
    items = (payload.get("data") or {}).get("items") or []
    return {str(item["code"]): int(item["id"]) for item in items}


def ensure_courses(
    api: Api, engine: Engine | None, password: str, dry_run: bool
) -> dict[str, int]:
    if engine is not None:
        existing: dict[str, int] = course_ids(engine)
    elif dry_run:
        existing = {}
    else:
        # 编码全局唯一，先按全站课程去重，避免重复创建触发 400
        existing = all_course_ids(api, password)
    created: list[str] = []
    for spec in COURSES:
        if spec.code in existing:
            continue
        created.append(spec.code)
        if dry_run:
            continue
        token = api.login(spec.teacher, password)
        payload = api.call(
            "POST",
            "/api/courses",
            token=token,
            body={
                "name": spec.name,
                "code": spec.code,
                "description": spec.description,
                "semester": DEMO_SEMESTER,
            },
        )
        existing[spec.code] = int((payload.get("data") or {})["id"])
    if created:
        print(f"新建课程 {len(created)} 门：{', '.join(created)}")
    # 已有课程（如首发时用管理员创建的数据结构）把负责教师补齐，避免列表页显示异常
    if engine is not None and not dry_run:
        with engine.begin() as conn:
            for spec in COURSES:
                conn.execute(
                    text(
                        "update courses set teacher_id = "
                        "(select id from users where username = :teacher) "
                        "where code = :code"
                    ),
                    {"teacher": spec.teacher, "code": spec.code},
                )
    return existing


def plan_memberships() -> dict[str, set[str]]:
    """每个学生轮转加入 3 门课，保证 8 门课都有十余人、且分布不集中在少数课。"""
    codes = [spec.code for spec in COURSES]
    mapping: dict[str, set[str]] = {}
    for index, username in enumerate(STUDENTS):
        mapping[username] = {codes[(index * 3 + step) % len(codes)] for step in range(3)}
    for username, code in ASSISTANTS:
        mapping[username].add(code)
    return mapping


def ensure_memberships(
    api: Api, ids: dict[str, int], password: str, dry_run: bool
) -> dict[str, list[str]]:
    """加入课程；返回「课程编码 → 已加入学生」映射，供后续挑问题作者用。"""
    memberships = plan_memberships()
    enrolled: dict[str, list[str]] = {code: [] for code in ids}
    for username in STUDENTS:
        for code in sorted(memberships[username]):
            enrolled.setdefault(code, []).append(username)
            if dry_run:
                continue
            token = api.login(username, password)
            api.call(
                "POST",
                f"/api/courses/{ids[code]}/join",
                token=token,
                allow=(200, 400),
            )
    if not dry_run:
        print(f"课程成员关系已写入：{sum(len(v) for v in enrolled.values())} 条")
    return enrolled


def ensure_assistants(api: Api, ids: dict[str, int], password: str, dry_run: bool) -> None:
    """助教走正式链路：学生申请 → 该课教师审核通过（重复申请/审核按 400 忽略）。"""
    teachers = {spec.code: spec.teacher for spec in COURSES}
    for username, code in ASSISTANTS:
        if dry_run:
            print(f"[dry-run] {username} 申请 {code} 助教并由 {teachers[code]} 审核通过")
            continue
        student_token = api.login(username, password)
        api.call(
            "POST",
            f"/api/courses/{ids[code]}/assistant-applications",
            token=student_token,
            allow=(200, 400),
        )
        teacher_token = api.login(teachers[code], password)
        api.call(
            "POST",
            f"/api/courses/{ids[code]}/assistant-applications/{_user_id(api, username, student_token)}"
            "/review",
            token=teacher_token,
            body={"action": "approve", "comment": "演示数据：课程助教配置"},
            allow=(200, 400),
        )
    if not dry_run:
        print(f"助教已授予 {len(ASSISTANTS)} 人：{'、'.join(u for u, _ in ASSISTANTS)}")


def _user_id(api: Api, username: str, token: str) -> int:
    payload = api.call("GET", "/api/users/me", token=token)
    return int((payload.get("data") or {})["id"])


def existing_question_titles(api: Api, course_id: int, token: str) -> set[str]:
    """无库时按课程拉一次现有问题标题，用于幂等去重。"""
    payload = api.call(
        "GET", f"/api/questions?course_id={course_id}&page_size=100", token=token
    )
    items = (payload.get("data") or {}).get("items") or []
    return {str(item["title"]) for item in items}


def ensure_questions(
    api: Api,
    engine: Engine | None,
    ids: dict[str, int],
    enrolled: dict[str, list[str]],
    password: str,
    dry_run: bool,
    delay_ms: int = 0,
) -> int:
    """按题库提问。delay_ms 用于拉开间隔：提问会触发后台 AI 回答，灌太快会挤爆执行池。"""
    if engine is not None:
        with engine.connect() as conn:
            existing = {
                (int(row[0]), str(row[1]))
                for row in conn.execute(text("select course_id, title from questions"))
            }
    else:
        existing = set()
        if not dry_run:
            for code, course_id in ids.items():
                authors = enrolled.get(code) or list(STUDENTS)
                token = api.login(authors[0], password)
                existing |= {(course_id, title) for title in existing_question_titles(
                    api, course_id, token
                )}
    created = 0
    for code, items in QUESTION_BANK.items():
        course_id = ids[code]
        authors = enrolled.get(code) or list(STUDENTS)
        for offset, (title, body) in enumerate(items):
            if (course_id, title) in existing:
                continue
            created += 1
            if dry_run:
                continue
            author = authors[offset % len(authors)]
            token = api.login(author, password)
            api.call(
                "POST",
                "/api/questions",
                token=token,
                body={"title": title, "body": body, "course_id": course_id},
            )
            if delay_ms > 0:
                time.sleep(delay_ms / 1000)
    print(f"新增问题 {created} 条（题库共 {sum(len(v) for v in QUESTION_BANK.values())} 条）")
    return created


# —— 内容类数据：教材、回答、评论、投票、标签（全部走 HTTP 接口写入）——
def course_teacher(code: str) -> str:
    """课程编码 → 负责教师用户名（教材导入限负责教师与管理员）。"""
    for spec in COURSES:
        if spec.code == code:
            return spec.teacher
    raise KeyError(f"未定义的课程编码：{code}")


def _rows(engine: Engine, sql: str) -> list[tuple]:
    with engine.connect() as conn:
        return [tuple(row) for row in conn.execute(text(sql)).all()]


def _usernames(engine: Engine) -> dict[int, str]:
    return {int(r[0]): str(r[1]) for r in _rows(engine, "select id, username from users")}


def _course_members(engine: Engine) -> dict[int, list[int]]:
    members: dict[int, list[int]] = {}
    for course_id, user_id in _rows(
        engine, "select course_id, user_id from course_members order by course_id, user_id"
    ):
        members.setdefault(int(course_id), []).append(int(user_id))
    return members


def _enrolled_from_db(engine: Engine, ids: dict[str, int]) -> dict[str, list[str]]:
    """库里读「课程 → 成员用户名」，用于跳过成员播种时仍能挑到合法提问作者。"""
    names = _usernames(engine)
    members = _course_members(engine)
    return {
        code: [names[uid] for uid in members.get(course_id, []) if uid in names]
        for code, course_id in ids.items()
    }


def _question_index(engine: Engine) -> dict[tuple[int, str], tuple[int, int]]:
    """(课程 id, 标题) → (问题 id, 作者 id)；只取未软删的问题。"""
    index: dict[tuple[int, str], tuple[int, int]] = {}
    for qid, course_id, title, author_id in _rows(
        engine,
        "select id, course_id, title, author_id from questions where deleted_at is null",
    ):
        index[(int(course_id), str(title))] = (int(qid), int(author_id))
    return index


def ensure_materials(api: Api, ids: dict[str, int], password: str, dry_run: bool) -> int:
    """导入课程教材与实验指导：按（课程, 文件名）去重，重复执行不会重复切分。"""
    imported = 0
    for code, course_id in ids.items():
        specs = MATERIAL_LIBRARY.get(code)
        if not specs:
            continue
        token = api.login(course_teacher(code), password)
        payload = api.call("GET", f"/api/courses/{course_id}/materials", token=token)
        known = {
            str(item.get("filename") or "")
            for item in (payload.get("data") or {}).get("items") or []
        }
        for filename, title in specs:
            path = MATERIAL_DIR / filename
            if not path.exists():
                print(f"  跳过 {code}：缺少教材原稿 {filename}")
                continue
            if filename in known:
                continue
            imported += 1
            if dry_run:
                print(f"[dry-run] 导入教材 {code}：{filename}")
                continue
            result = api.upload(
                f"/api/courses/{course_id}/materials",
                file_path=path,
                token=token,
                fields={"title": title},
            )
            material = (result.get("data") or {}).get("material") or {}
            print(f"  教材已导入 {code}：{filename}（{material.get('chunk_count')} 个切片）")
    print(f"教材新增 {imported} 份")
    return imported


def ensure_answers(
    api: Api, engine: Engine | None, ids: dict[str, int], password: str, dry_run: bool
) -> int:
    """按「标题配对」写回答：标题对不上只跳过，避免把答案挂到别的问题上。"""
    if engine is None:
        print("无库模式跳过回答：配对回答需按标题定位问题 id")
        return 0
    questions = _question_index(engine)
    names = _usernames(engine)
    members = _course_members(engine)
    answered = {
        (int(r[0]), str(r[1]))
        for r in _rows(
            engine,
            "select q.course_id, q.title from answers a join questions q on q.id = a.question_id "
            "where a.is_ai = 0 and a.deleted_at is null",
        )
    }
    created = 0
    for code, items in ANSWER_BANK.items():
        course_id = ids.get(code)
        if course_id is None:
            continue
        pool = [uid for uid in members.get(course_id, []) if uid in names]
        for offset, (title, body) in enumerate(items):
            key = (course_id, title)
            row = questions.get(key)
            if row is None:
                print(f"  跳过回答：{code} 未找到问题「{title}」")
                continue
            if key in answered:
                continue
            question_id, asker_id = row
            candidates = [uid for uid in pool if uid != asker_id]
            if not candidates:
                continue
            author_id = candidates[offset % len(candidates)]
            created += 1
            answered.add(key)
            if dry_run:
                continue
            token = api.login(names[author_id], password)
            api.call(
                "POST",
                f"/api/questions/{question_id}/answers",
                token=token,
                body={"body": body},
            )
    print(f"新增回答 {created} 条")
    return created


def ensure_comments(
    api: Api, engine: Engine | None, ids: dict[str, int], password: str, dry_run: bool
) -> int:
    """给人工回答补评论，并按三分之一比例补二级回复（演示评论线程）。"""
    if engine is None:
        print("无库模式跳过评论")
        return 0
    names = _usernames(engine)
    members = _course_members(engine)
    answers = _rows(
        engine,
        "select a.id, q.course_id, a.author_id from answers a "
        "join questions q on q.id = a.question_id "
        "where a.is_ai = 0 and a.deleted_at is null order by a.id",
    )
    commented = {
        int(r[0])
        for r in _rows(
            engine,
            "select distinct answer_id from comments where answer_id is not null "
            "and deleted_at is null",
        )
    }
    created = 0
    for index, (answer_id, course_id, author_id) in enumerate(answers):
        if int(answer_id) in commented:
            continue
        code = next((c for c, cid in ids.items() if cid == int(course_id)), "")
        pool_texts = COMMENT_POOL.get(code)
        if not pool_texts:
            continue
        voters = [uid for uid in members.get(int(course_id), []) if uid != int(author_id)]
        if not voters:
            continue
        created += 1
        if dry_run:
            continue
        text = pool_texts[index % len(pool_texts)]
        token = api.login(names[voters[index % len(voters)]], password)
        first = api.call(
            "POST",
            f"/api/answers/{answer_id}/comments",
            token=token,
            body={"body": text},
        )
        if index % 3 != 0:
            continue
        reply_author = voters[(index + 1) % len(voters)]
        reply_token = api.login(names[reply_author], password)
        api.call(
            "POST",
            f"/api/answers/{answer_id}/comments",
            token=reply_token,
            body={
                "body": f"补充一句：{pool_texts[(index + 1) % len(pool_texts)]}",
                "parent_id": int((first.get("data") or {}).get("id") or 0),
            },
            allow=(200, 400),
        )
        created += 1
    print(f"新增评论 {created} 条")
    return created


def ensure_votes(
    api: Api, engine: Engine | None, ids: dict[str, int], password: str, dry_run: bool
) -> int:
    """给问题与人工回答补赞成票：按（目标, 用户）去重，已有票的不再动。"""
    if engine is None:
        print("无库模式跳过投票")
        return 0
    names = _usernames(engine)
    members = _course_members(engine)
    voted_questions = {
        (int(r[0]), int(r[1]))
        for r in _rows(engine, "select question_id, user_id from question_votes")
    }
    voted_answers = {
        (int(r[0]), int(r[1]))
        for r in _rows(engine, "select answer_id, user_id from answer_votes")
    }
    questions = _rows(
        engine,
        "select id, course_id, author_id from questions where deleted_at is null order by id",
    )
    answers = _rows(
        engine,
        "select a.id, q.course_id, a.author_id from answers a "
        "join questions q on q.id = a.question_id "
        "where a.is_ai = 0 and a.deleted_at is null order by a.id",
    )
    created = 0
    for index, (qid, course_id, author_id) in enumerate(questions):
        pool = [uid for uid in members.get(int(course_id), []) if uid != int(author_id)]
        for step in range(min(5, len(pool))):
            voter = pool[(index + step) % len(pool)]
            if (int(qid), voter) in voted_questions:
                continue
            created += 1
            voted_questions.add((int(qid), voter))
            if dry_run:
                continue
            token = api.login(names[voter], password)
            api.call(
                "POST",
                "/api/votes",
                token=token,
                body={"target_type": "question", "target_id": int(qid), "value": 1},
                allow=(200, 400),
            )
    for index, (aid, course_id, author_id) in enumerate(answers):
        pool = [uid for uid in members.get(int(course_id), []) if uid != int(author_id)]
        for step in range(min(3, len(pool))):
            voter = pool[(index + step + 1) % len(pool)]
            if (int(aid), voter) in voted_answers:
                continue
            created += 1
            voted_answers.add((int(aid), voter))
            if dry_run:
                continue
            token = api.login(names[voter], password)
            api.call(
                "POST",
                "/api/votes",
                token=token,
                body={"target_type": "answer", "target_id": int(aid), "value": 1},
                allow=(200, 400),
            )
    print(f"新增投票 {created} 条")
    return created


def ensure_question_tags(
    api: Api, engine: Engine | None, ids: dict[str, int], password: str, dry_run: bool
) -> int:
    """给没有问题标签的问题绑定 2 个自定义标签（由作者执行，内联创建 type=custom）。"""
    if engine is None:
        print("无库模式跳过标签绑定")
        return 0
    names = _usernames(engine)
    tagged = {
        int(r[0]) for r in _rows(engine, "select distinct question_id from question_tags")
    }
    rows = _rows(
        engine,
        "select id, course_id, author_id from questions where deleted_at is null order by id",
    )
    code_of = {course_id: code for code, course_id in ids.items()}
    created = 0
    for index, (qid, course_id, author_id) in enumerate(rows):
        if int(qid) in tagged:
            continue
        code = code_of.get(int(course_id))
        pool = TAG_POOL.get(code or "")
        author = names.get(int(author_id))
        if not pool or not author:
            continue
        names_pick = [pool[index % len(pool)], pool[(index + 2) % len(pool)]]
        created += 1
        if dry_run:
            continue
        token = api.login(author, password)
        api.call(
            "POST",
            f"/api/questions/{int(qid)}/tags",
            token=token,
            body={"tag_ids": names_pick},
            allow=(200, 400),
        )
    print(f"新增标签绑定 {created} 个问题")
    return created



# 演示用工作流 skill：只描述可复用路径（条件/步骤/要点/检查），不承载授权或角色提升
SKILLS: tuple[dict, ...] = (
    {
        "name": "课程问答的教材取证路径",
        "task_type": "chat",
        "course_code": "CS101",
        "content": {
            "conditions": ["学生提问概念辨析或复杂度比较", "课程已导入教材并建好知识卡片"],
            "steps": [
                "先用检索工具在当前课程教材里查关键词，拿到章节路径与原文片段",
                "按卡片 id 取回摘要，确认章节归属后再组织答案",
                "答案按「结论 / 依据 / 适用边界」三段文字小标题展开，不使用链接",
            ],
            "tips": [
                "复杂度结论至少给一句推导要点，不要只写结果",
                "教材没有覆盖时明确说明缺失，再补通用知识并标注为一般经验",
            ],
            "checks": [
                "每段结论都能对应到检索到的原文",
                "没有出现超链接、图片或伪造的站内地址",
            ],
            "max_tokens": 1200,
        },
    },
    {
        "name": "教材缺失时的降级回答",
        "task_type": "chat",
        "course_code": None,
        "content": {
            "conditions": ["课程未导入教材", "检索结果为空或检索服务不可用"],
            "steps": [
                "先说明当前课程暂无可用教材依据",
                "改用课程知识树或站内已发布问答作为参考",
                "仍无依据时给通用解释，并明确标注未经验证",
            ],
            "tips": ["不要为了凑引用去编造章节号、页码或卡片标题"],
            "checks": ["回答里没有把未验证内容说成课程教材结论"],
            "max_tokens": 900,
        },
    },
    {
        "name": "相似问题检索的收敛策略",
        "task_type": "similar_questions",
        "course_code": None,
        "content": {
            "conditions": ["学生在提问前需要确认是否已有同类问题"],
            "steps": [
                "先按课程范围检索同义关键词，再按标签收紧范围",
                "只保留标题语义确实重叠的条目，最多 5 条",
                "按「问题—相同点—差异点」文字小标题说明为什么算相似",
            ],
            "tips": ["标题字面相近但考点不同的不算相似，宁少不滥"],
            "checks": ["返回的问题 id 与标题都来自本次检索结果", "没有自造链接或拼接地址"],
            "max_tokens": 800,
        },
    },
    {
        "name": "课程问答内容审核扫描",
        "task_type": "moderation_scan",
        "course_code": None,
        "content": {
            "conditions": ["教师或助教对批量问答发起审核扫描"],
            "steps": [
                "逐条判断是否离题、是否含人身攻击、是否泄露隐私",
                "命中时给出问题代码与原文片段，不写处罚建议",
                "无命中时明确输出通过，不要凑数报问题",
            ],
            "tips": ["技术争论不算违规；批评课程安排但没有攻击个人也不判违规"],
            "checks": ["每条结论都能定位到具体问题 id", "没有替教师做封禁或删帖决定"],
            "max_tokens": 1000,
        },
    },
    {
        "name": "每日问答巡检的优先级排序",
        "task_type": "patrol_scan",
        "course_code": None,
        "content": {
            "conditions": ["每天对在授课程做一次无人应答问题的巡检"],
            "steps": [
                "先统计超过 48 小时无人应答的问题",
                "按报名人数与考试临近程度排优先级",
                "输出「课程—待处理问题—建议动作」三段文字小标题",
            ],
            "tips": ["优先处理有争议标记或多次追问的问题"],
            "checks": ["清单里的问题 id 与标题都来自真实检索", "没有替教师承诺具体答疑时间"],
            "max_tokens": 1200,
        },
    },
)


def ensure_skills(
    api: Api, ids: dict[str, int], password: str, dry_run: bool
) -> None:
    """管理员建 skill 草稿并发布：发布后才会被注入计划提示。"""
    token = api.login("admin", password)
    payload = api.call("GET", "/api/governance/skills?page_size=100", token=token)
    known = {
        str(item["name"]): (int(item["id"]), str(item["status"]))
        for item in (payload.get("data") or {}).get("items") or []
    }
    created = published = 0
    for spec in SKILLS:
        code = spec["course_code"]
        name = spec["name"]
        if name in known:
            skill_id, status = known[name]
            if status == "active" or dry_run:
                continue
        else:
            created += 1
            if dry_run:
                continue
            body = {
                "name": name,
                "task_type": spec["task_type"],
                "course_id": ids[code] if code else None,
                "content": spec["content"],
            }
            data = api.call("POST", "/api/governance/skills", token=token, body=body)["data"]
            skill_id = int(data["id"])
        api.call("POST", f"/api/governance/skills/{skill_id}/publish", token=token, body={})
        published += 1
    print(f"skill 新建 {created} 个，发布 {published} 个（共 {len(SKILLS)} 个）")


def ensure_ai_answers(
    api: Api, engine: Engine | None, password: str, limit: int, wait_s: int, dry_run: bool
) -> int:
    """把失败或卡住的 AI 回答逐条重跑：串行触发 + 等待，避免把执行池一次挤爆。"""
    if engine is None or limit <= 0:
        return 0
    names = _usernames(engine)
    rows = _rows(
        engine,
        "select a.question_id, q.author_id, a.ai_status from answers a "
        "join questions q on q.id = a.question_id "
        "where a.is_ai = 1 and a.deleted_at is null "
        "and a.ai_status in ('failed', 'generating') order by a.question_id",
    )
    if not rows:
        print("AI 回答无需重跑")
        return 0
    todo = rows[:limit]
    print(f"AI 回答待重跑 {len(todo)} 条（库内失败/生成中共 {len(rows)} 条）")
    triggered = 0
    for question_id, author_id, status in todo:
        author = names.get(int(author_id))
        if not author:
            continue
        if dry_run:
            print(f"[dry-run] 重跑问题 {question_id}（{status}）")
            triggered += 1
            continue
        token = api.login(author, password)
        try:
            if status == "failed":
                api.call(
                    "POST", f"/api/questions/{question_id}/ai-answer/retry", token=token
                )
            else:
                api.call("GET", f"/api/questions/{question_id}/ai-answer", token=token)
        except ApiError as error:
            print(f"  跳过问题 {question_id}：HTTP {error.status}")
            continue
        triggered += 1
        print(f"  已触发问题 {question_id}（{status}），等待 {wait_s}s")
        time.sleep(wait_s)
    print(f"AI 回答重跑触发 {triggered} 条")
    return triggered


def report(engine: Engine | None, api: Api, password: str) -> None:
    if engine is None:
        report_via_api(api, password)
        return
    with engine.connect() as conn:
        users = dict(conn.execute(text("select role, count(*) from users group by role")).all())
        courses = conn.execute(text("select count(*) from courses")).scalar_one()
        members = conn.execute(text("select count(*) from course_members")).scalar_one()
        assistants = conn.execute(
            text("select count(*) from course_assistants where status = 'approved'")
        ).scalar_one()
        questions = conn.execute(text("select count(*) from questions")).scalar_one()
        answers = conn.execute(
            text("select count(*) from answers where is_ai = 0 and deleted_at is null")
        ).scalar_one()
        ai_answers = dict(
            conn.execute(
                text("select ai_status, count(*) from answers where is_ai = 1 group by ai_status")
            ).all()
        )
        comments = conn.execute(text("select count(*) from comments")).scalar_one()
        votes = conn.execute(
            text(
                "select (select count(*) from question_votes) + (select count(*) from answer_votes)"
            )
        ).scalar_one()
        materials = conn.execute(text("select count(*) from course_materials")).scalar_one()
        chunks = conn.execute(text("select count(*) from course_chunks")).scalar_one()
        tags = conn.execute(text("select count(*) from question_tags")).scalar_one()
        per_course = conn.execute(
            text(
                "select c.name, count(q.id) from courses c left join questions q on q.course_id = c.id "
                "group by c.id order by c.id"
            )
        ).all()
    print("—— 当前数据 ——")
    print(f"用户：admin {users.get('admin', 0)} / teacher {users.get('teacher', 0)} / "
          f"student {users.get('student', 0)}")
    print(f"课程 {courses} 门，成员关系 {members} 条，已通过助教 {assistants} 名，问题 {questions} 条")
    print(f"人工回答 {answers} 条，评论 {comments} 条，投票 {votes} 条，问题标签 {tags} 条")
    print(f"教材 {materials} 份 / 切片 {chunks} 个")
    ai_summary = "、".join(f"{status} {count}" for status, count in sorted(ai_answers.items()))
    print(f"AI 回答：{ai_summary or '无'}")
    for name, count in per_course:
        print(f"  {name}：{count} 条问题")


def report_via_api(api: Api, password: str) -> None:
    """没有库权限时的只读汇总：课程列表自带成员数与问题数。"""
    token = api.login(STUDENTS[0], password)
    payload = api.call("GET", "/api/courses?page_size=100", token=token)
    items = (payload.get("data") or {}).get("items") or []
    print("—— 当前数据（接口口径）——")
    print(f"课程 {len(items)} 门")
    for item in items:
        print(
            f"  {item.get('name')}（{item.get('code')}｜{item.get('teacher_name')}）："
            f"成员 {item.get('member_count')} 人，问题 {item.get('question_count')} 条"
        )


def resolve_password(cli_value: str | None) -> str:
    if cli_value:
        return cli_value
    env_value = os.environ.get("DEMO_PASSWORD")
    if env_value:
        return env_value
    if SECRET_PASSWORD_FILE.exists():
        return SECRET_PASSWORD_FILE.read_text(encoding="utf-8").strip()
    raise SystemExit("缺少密码：用 --password 或 DEMO_PASSWORD 传入演示账号统一密码")


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="播种演示数据（可重复执行）")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000", help="后端地址")
    parser.add_argument(
        "--api-prefix",
        default="",
        help="走前端 BFF 时填 /api/backend（直连后端留空）",
    )
    parser.add_argument(
        "--pace-ms", type=int, default=150, help="每个请求之间的间隔毫秒数（默认 150）"
    )
    parser.add_argument("--password", default=None, help="演示账号统一密码")
    parser.add_argument("--dry-run", action="store_true", help="只打印计划，不写数据")
    parser.add_argument(
        "--no-db",
        action="store_true",
        help="不连数据库：只能跑在 HTTP 上，教师角色修正需在库上单独执行（脚本会打印 SQL）",
    )
    parser.add_argument(
        "--stop-after-register",
        action="store_true",
        help="只注册账号后退出；无库模式建教师时先跑一次，改完角色再跑完整流程",
    )
    parser.add_argument(
        "--skip-accounts",
        action="store_true",
        help="跳过账号注册与教师角色修正，只补内容数据（教材/问题/回答/评论/投票/标签）",
    )
    parser.add_argument(
        "--skip-memberships",
        action="store_true",
        help="跳过加入课程与助教申请审核（已有数据时用，省掉上百个必定 400 的请求）",
    )
    parser.add_argument(
        "--skip-questions",
        action="store_true",
        help="跳过提问（提问会自动触发 AI 回答，属重活；只想补问答时配合使用）",
    )
    parser.add_argument(
        "--question-delay-ms",
        type=int,
        default=0,
        help="两条提问之间的额外间隔毫秒（默认 0；线上补数据建议 3000，避免挤爆执行池）",
    )
    parser.add_argument(
        "--only-ai",
        action="store_true",
        help="只做 AI 回答重跑（配合 --ai-retry-limit 使用，其余步骤全部跳过）",
    )
    parser.add_argument(
        "--ai-retry-limit",
        type=int,
        default=0,
        help="本次最多重跑多少条失败/卡住的 AI 回答（默认 0 表示不做）",
    )
    parser.add_argument(
        "--ai-wait-s",
        type=int,
        default=60,
        help="每条 AI 回答触发后的等待秒数（串行执行，给上游模型留出生成时间）",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    password = resolve_password(args.password)
    engine = None if args.no_db else create_engine(settings.database_url, future=True)
    api = Api(args.base_url, args.api_prefix, args.pace_ms)

    if args.skip_accounts:
        print("跳过账号注册与角色修正（--skip-accounts）")
    else:
        known = username_set(engine)
        if known is None:
            print("未连接数据库：账号按「全部尝试注册」处理，重复注册的 400 视为已存在")
            candidates = [*TEACHERS, *STUDENTS]
        else:
            candidates = [name for name in (*TEACHERS, *STUDENTS) if name not in known]
        print(f"待注册账号 {len(candidates)} 个")
        if not args.dry_run:
            for name in candidates:
                api.register(name, password)
        if args.stop_after_register:
            promote_teachers(engine, args.dry_run)
            return 0
        promote_teachers(engine, args.dry_run)

    ids = ensure_courses(api, engine, password, args.dry_run)
    if args.dry_run:
        print(f"[dry-run] 课程编码：{', '.join(spec.code for spec in COURSES)}")
        return 0

    if args.skip_memberships:
        enrolled = _enrolled_from_db(engine, ids) if engine is not None else {}
        print("跳过成员关系与助教（--skip-memberships），作者取自库内成员")
    else:
        enrolled = ensure_memberships(api, ids, password, args.dry_run)
        ensure_assistants(api, ids, password, args.dry_run)
    if args.only_ai:
        ensure_ai_answers(
            api, engine, password, args.ai_retry_limit, args.ai_wait_s, args.dry_run
        )
        report(engine, api, password)
        return 0
    # 顺序有讲究：先导入教材，再提问 —— AI 回答在提问时就生成，教材没进库就检索不到依据
    ensure_materials(api, ids, password, args.dry_run)
    if not args.skip_questions:
        ensure_questions(
            api, engine, ids, enrolled, password, args.dry_run, args.question_delay_ms
        )
    ensure_answers(api, engine, ids, password, args.dry_run)
    ensure_comments(api, engine, ids, password, args.dry_run)
    ensure_votes(api, engine, ids, password, args.dry_run)
    ensure_question_tags(api, engine, ids, password, args.dry_run)
    ensure_skills(api, ids, password, args.dry_run)
    ensure_ai_answers(
        api, engine, password, args.ai_retry_limit, args.ai_wait_s, args.dry_run
    )
    report(engine, api, password)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
