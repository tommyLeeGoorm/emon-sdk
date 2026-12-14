$version: "2"

namespace kr.or.hrdkorea.emon.hist

use smithy.protocols#rpcv2Json

/// 이 오퍼레이션은 environment 가 test 일 때 쓰는 `<경로>_test` 경로가 있다. 없는 오퍼레이션은 test 환경에서 막는다.
/// 생성기는 커스텀 트레이트의 값을 내보내지 못해서(unhandled trait) 값 없이 존재 표시만 쓴다.
@trait(selector: "operation")
structure emonTestPath {}

/// emon hist 가 쓰는 프로토콜 표시. 표준 프로토콜이 아니라서 직접 정의했다.
@protocolDefinition(traits: [emonTestPath])
@trait(selector: "service")
structure emonJson {}

@rpcv2Json
@emonJson
service EmonHist {
    version: "v2"
    operations: [PostScoreHist, PostUserHist]
}

@http(method: "POST", uri: "/score_hist")
@emonTestPath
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
