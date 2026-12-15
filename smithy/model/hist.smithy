$version: "2"

namespace kr.or.hrdkorea.emon.hist

use smithy.protocols#rpcv2Json

/// emon hist 가 쓰는 프로토콜 표시. 표준 프로토콜이 아니라서 직접 정의했다.
/// 생성기는 이 프로토콜을 모르기 때문에 서비스에 @rpcv2Json 도 달고, 클라이언트를 만들 때 EmonJsonProtocol 로 바꿔 끼운다.
@protocolDefinition
@trait(selector: "service")
structure emonJson {}

@rpcv2Json
@emonJson
service EmonHist {
    version: "v2"
    operations: [PostScoreHist, PostUserHist]
}

@http(method: "POST", uri: "/score_hist")
operation PostScoreHist {
    input: PostScoreHistRequest
    output: PostScoreHistResponse
    errors: [EmonHistValidationException, EmonHistUnauthorizedException]
}

@http(method: "POST", uri: "/user_hist")
operation PostUserHist {
    input: PostUserHistRequest
    output: PostUserHistResponse
    errors: [EmonHistValidationException, EmonHistUnauthorizedException]
}

structure PostScoreHistRequest {
    @required
    dataList: ScoreHistList
}

structure PostScoreHistResponse {
    status: String
    code: String
    @jsonName("data_cnt")
    dataCnt: Integer
}

structure PostUserHistRequest {
    @required
    dataList: UserHistList
}

structure PostUserHistResponse {
    status: String
    code: String
    @jsonName("data_cnt")
    dataCnt: Integer
}

list ScoreHistList {
    member: ScoreHist
}

list UserHistList {
    member: UserHist
}

structure ScoreHist {
    @required
    agentPk: String
    @required
    seq: Integer
    @required
    userAgentPk: String
    @required
    courseAgentPk: String
    @required
    classAgentPk: String
    evalType: String
    @required
    score: Integer
    @required
    changeState: String
    @required
    regDate: String
}

structure UserHist {
    @required
    agentPk: String
    @required
    seq: Integer
    @required
    userAgentPk: String
    @required
    userName: UserName
    @required
    changeState: String
    @required
    regDate: String
}

/// HTTP 400. 응답 바디의 msg 가 message 가 된다.
@error("client")
@httpError(400)
structure EmonHistValidationException {
    @jsonName("msg")
    message: String
}

/// 인증 헤더 거부. HTTP 401 가정.
@error("client")
@httpError(401)
structure EmonHistUnauthorizedException {
    @jsonName("msg")
    message: String
}

@sensitive
string UserName
